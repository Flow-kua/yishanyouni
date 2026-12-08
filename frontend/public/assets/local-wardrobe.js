(function () {
  "use strict";

  const stores = ["clothes", "drafts", "outfits", "photos", "generations", "publications", "setup"];
  const previewUrls = new Map();
  let database;
  let starter;

  function randomId(size = 16) {
    return Array.from(crypto.getRandomValues(new Uint8Array(size)), n => n.toString(16).padStart(2, "0")).join("");
  }

  function result(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function open() {
    if (!database) {
      const request = indexedDB.open("yishan-device-wardrobe", 1);
      request.onupgradeneeded = () => stores.forEach(name => request.result.createObjectStore(name, { keyPath: "id" }));
      database = result(request);
    }
    return database;
  }

  async function read(store, id) {
    const db = await open();
    const object = db.transaction(store).objectStore(store);
    return result(id === undefined ? object.getAll() : object.get(id));
  }

  async function write(names, action) {
    const db = await open();
    const transaction = db.transaction(names, "readwrite");
    const done = new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error || new Error("本机数据未保存。"));
    });
    const store = name => transaction.objectStore(name);
    try {
      const value = await action(store);
      await done;
      return value;
    } catch (error) {
      try { transaction.abort(); } catch {}
      await done.catch(() => {});
      throw error;
    }
  }

  function save(store, item) {
    return write([store], db => result(db(store).put(item))).then(() => item);
  }

  function required(item, message) {
    if (!item) throw new Error(message);
    return item;
  }

  async function starterClothing() {
    if (await read("setup", "samples-v1")) return;
    let items;
    try {
      const response = await fetch("/api/public/wardrobe/samples", { signal: AbortSignal.timeout(4000) });
      if (!response.ok) return;
      items = (await response.json()).data;
      if (!Array.isArray(items) || !items.length) return;
    } catch {
      return;
    }
    await write(["clothes", "setup"], async store => {
      const clothes = store("clothes");
      const setup = store("setup");
      if (await result(setup.get("samples-v1"))) return;
      for (const item of items) {
        await result(clothes.put({
          ...item, image_ref: item.id, recognition_provider: "sample", recognition_status: "succeeded",
          created_at: "2026-01-01T00:00:00Z",
        }));
      }
      await result(setup.put({ id: "samples-v1" }));
    });
  }

  async function start() {
    if (!starter) starter = starterClothing().finally(() => { starter = null; });
    return starter;
  }

  async function photoUrl(id) {
    if (!id) return null;
    if (previewUrls.has(id)) return previewUrls.get(id);
    const photo = await read("photos", id);
    if (!photo) return null;
    if (!previewUrls.has(id)) previewUrls.set(id, URL.createObjectURL(photo.blob));
    return previewUrls.get(id);
  }

  function normalizedCategory(category) {
    return category === "裤子" ? "下装" : category;
  }

  async function clothingView(item) {
    return { ...item, category: normalizedCategory(item.category), image_url: item.image_url || await photoUrl(item.image_ref) };
  }

  async function taskView(task) {
    return task ? { ...task, result_url: await photoUrl(task.result_ref) } : null;
  }

  async function outfitView(outfit) {
    const { submission_key, ...record } = outfit;
    return {
      ...record,
      story: await storyView(outfit.story),
      items: await Promise.all(outfit.items.map(clothingView)),
      tryon_task: await taskView(outfit.tryon_task),
    };
  }

  async function storyView(story) {
    if (!story || !story.local_image_ref) return story;
    return { ...story, image_url: await photoUrl(story.local_image_ref) };
  }

  async function clothingDraft(form) {
    const file = form.get("file");
    let draft;
    if (file instanceof Blob) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
        throw new Error("请选择 8 MB 以内的 JPEG、PNG 或 WebP 图片。");
      }
      const bitmap = await createImageBitmap(file).catch(() => { throw new Error("无法读取这张照片。"); });
      bitmap.close();
      const id = randomId();
      draft = {
        id, image_ref: id, created_at: new Date().toISOString(), provider: "local", is_mock: false,
        status: "ready", suggestions: {
          name: (file.name || "").replace(/\.[^.]+$/, "").slice(0, 100), category: "其他", color: "",
        }, error: null,
      };
      await write(["drafts", "photos"], async store => {
        await result(store("photos").put({ id, blob: file }));
        await result(store("drafts").put(draft));
      });
    } else {
      draft = required(await read("drafts", form.get("image_ref")), "这张待确认照片已不存在。");
    }
    return { ...draft, image_url: await photoUrl(draft.image_ref) };
  }

  async function addClothing(body) {
    const item = await write(["clothes", "drafts"], async store => {
      const draft = required(await result(store("drafts").get(body.image_ref)), "这张照片已使用或已移除。");
      const record = {
        ...body, id: draft.id, recognition_provider: "local", recognition_status: "manual",
        created_at: new Date().toISOString(),
      };
      await result(store("clothes").put(record));
      await result(store("drafts").delete(draft.id));
      return record;
    });
    return clothingView(item);
  }

  async function editClothing(id, body, remove) {
    const item = await write(["clothes"], async store => {
      const clothes = store("clothes");
      const current = required(await result(clothes.get(id)), "这件衣物已不存在。");
      const updated = remove ? { ...current, deleted_at: new Date().toISOString() } : { ...current, ...body, id };
      await result(clothes.put(updated));
      return updated;
    });
    return remove ? null : clothingView(item);
  }

  function emptyStory(outfit) {
    return { id: randomId(), outfit_id: outfit.id, title: "", content: "", date: outfit.created_at.slice(0, 10), created_at: outfit.created_at };
  }

  async function addOutfit(body, submissionKey) {
    const outfit = await write(["outfits", "clothes"], async store => {
      const outfits = store("outfits");
      const existing = submissionKey && (await result(outfits.getAll())).find(x => x.submission_key === submissionKey);
      if (existing) return existing;
      if (!Array.isArray(body.clothing_ids) || !body.clothing_ids.length || body.clothing_ids.length > 20 ||
          new Set(body.clothing_ids).size !== body.clothing_ids.length) throw new Error("请从衣橱选择 1–20 件不同的衣物。");
      const items = [];
      for (const id of body.clothing_ids) {
        const item = await result(store("clothes").get(id));
        if (!item || item.deleted_at) throw new Error("有衣物已移出衣橱，请重新选择。");
        items.push({ ...item, clothing_id: id });
      }
      const saved = { id: randomId(), created_at: new Date().toISOString(), style: body.style || "", items, tryon_task: null, submission_key: submissionKey };
      try { saved.avatar_snapshot = JSON.parse(localStorage.getItem('yishan-avatar-v1') || '{}'); }
      catch { saved.avatar_snapshot = {}; }
      saved.story = emptyStory(saved);
      await result(outfits.put(saved));
      return saved;
    });
    return outfitView(outfit);
  }

  async function makePreview(items) {
    if (!items.length) throw new Error("请先选择衣物。");
    const images = await Promise.all(items.map(async item => {
      const img = new Image();
      img.src = item.image_url || await photoUrl(item.image_ref);
      await img.decode();
      return img;
    }));
    const columns = Math.min(images.length, 4);
    const size = 240;
    const canvas = document.createElement("canvas");
    canvas.width = columns * size;
    canvas.height = Math.ceil(images.length / columns) * size;
    const context = canvas.getContext("2d");
    context.fillStyle = "#f3f1fa";
    context.fillRect(0, 0, canvas.width, canvas.height);
    images.forEach((image, index) => {
      const scale = Math.min((size - 24) / image.naturalWidth, (size - 24) / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      context.drawImage(image, index % columns * size + (size - width) / 2, Math.floor(index / columns) * size + (size - height) / 2, width, height);
    });
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error("本机预览生成失败。"));
    }, "image/jpeg", 0.88));
  }

  function previewItems(outfit, clothingIds) {
    const selected = clothingIds ? new Set(clothingIds) : null;
    const items = outfit.items.filter(item => !selected || selected.has(item.clothing_id));
    if (selected && items.length !== selected.size) throw new Error("请从这套穿搭中选择衣物。");
    return items;
  }

  async function createPreview(body) {
    const outfit = required(await read("outfits", body.outfit_id), "这套穿搭已不存在。");
    const items = previewItems(outfit, body.clothing_ids);
    return saveTryOn(outfit.id, await makePreview(items), body.clothing_ids, null);
  }

  async function saveTryOn(outfitId, blob, clothingIds, gender) {
    const id = randomId();
    const { task, previous } = await write(["outfits", "photos"], async store => {
      const outfits = store("outfits");
      const photos = store("photos");
      const current = required(await result(outfits.get(outfitId)), "这套穿搭已不存在。");
      const previous = current.tryon_task?.result_ref;
      const task = {
        id, outfit_id: outfitId, status: "succeeded", provider: gender ? "aidge" : "local", is_mock: false,
        result_ref: id, error: null, gender,
        clothing_ids: previewItems(current, clothingIds).map(item => item.clothing_id),
      };
      await result(photos.put({ id, blob }));
      await result(outfits.put({ ...current, tryon_task: task }));
      if (previous) await result(photos.delete(previous));
      return { task, previous };
    });
    if (previous && previewUrls.has(previous)) {
      URL.revokeObjectURL(previewUrls.get(previous));
      previewUrls.delete(previous);
    }
    return taskView(task);
  }

  async function storyFor(id) {
    return required((await read("outfits")).find(outfit => outfit.story?.id === id), "故事卡片已不存在。");
  }

  async function changeStory(outfitId, action) {
    return write(["outfits"], async store => {
      const outfits = store("outfits");
      const outfit = required(await result(outfits.get(outfitId)), "这套穿搭已不存在。");
      const story = action(outfit);
      await result(outfits.put({ ...outfit, story }));
      return story;
    });
  }

  async function saveStoryImage(outfitId, blob, character) {
    const id = randomId();
    const previous = await write(["outfits", "photos"], async store => {
      const outfits = store("outfits");
      const photos = store("photos");
      const outfit = required(await result(outfits.get(outfitId)), "这套穿搭已不存在。");
      const story = outfit.story || emptyStory(outfit);
      const previousRef = story.local_image_ref;
      await result(photos.put({ id, blob }));
      await result(outfits.put({
        ...outfit,
        story: { ...story, local_image_ref: id, character, status: "ready", updated_at: new Date().toISOString() },
      }));
      if (previousRef) await result(photos.delete(previousRef));
      return previousRef;
    });
    if (previous && previewUrls.has(previous)) {
      URL.revokeObjectURL(previewUrls.get(previous));
      previewUrls.delete(previous);
    }
  }

  async function storyRoute(method, id, operation, body) {
    if (!id && method === "POST") {
      return changeStory(body.outfit_id, outfit => outfit.story || emptyStory(outfit));
    }
    const outfit = await storyFor(id);
    if (method === "PATCH") {
      return storyView(await changeStory(outfit.id, current => ({ ...required(current.story, "故事已移除。"), ...body })));
    }
    if (method === "DELETE") return changeStory(outfit.id, () => null);
    if (operation === "generations") {
      const title = outfit.style || "这次的穿搭";
      const itemNames = outfit.items.map(item => item.name).join("、");
      return save("generations", {
        id: randomId(), story_id: id, status: "succeeded", provider: "local", is_mock: false,
        title, content: [`今天为这套穿搭选了${itemNames}。`, body.prompt?.trim()].filter(Boolean).join("\n"),
      });
    }
    if (operation === "adopt") {
      const generation = await read("generations", body.generation_id);
      if (!generation || generation.story_id !== id) throw new Error("这段草稿已失效。");
      return changeStory(outfit.id, current => ({
        ...required(current.story, "故事已移除。"), title: generation.title, content: generation.content,
      }));
    }
    return storyView(outfit.story);
  }

  async function request(path, options = {}) {
    const url = new URL(path, location.origin);
    const [resource, id, operation] = url.pathname.slice(1).split("/");
    const method = options.method || "GET";
    const body = typeof options.body === "string" ? JSON.parse(options.body) : options.body || {};
    if (resource === "health") return { status: "ok", mode: "browser", max_upload_mb: 8, chat_rounds: 5, tryon_max_items: null };
    if (resource === "clothes") {
      if (id === "recognitions" && method === "POST") return clothingDraft(body);
      if (id === "drafts") return Promise.all((await read("drafts")).map(clothingView));
      if (method === "POST") return addClothing(body);
      if (method === "PATCH" || method === "DELETE") return editClothing(id, body, method === "DELETE");
      if (operation === "outfits") {
        const all = await read("outfits");
        return Promise.all(all.filter(outfit => outfit.items.some(item => item.clothing_id === id)).map(outfitView));
      }
      if (id) return clothingView(required(await read("clothes", id), "这件衣物已不存在。"));
      await start();
      const category = url.searchParams.get("category");
      const items = (await read("clothes")).filter(item => !item.deleted_at && (!category || normalizedCategory(item.category) === normalizedCategory(category)));
      return Promise.all(items.sort((a, b) => b.created_at.localeCompare(a.created_at)).map(clothingView));
    }
    if (resource === "outfits") {
      if (method === "POST") return addOutfit(body, new Headers(options.headers).get("Idempotency-Key"));
      if (id) return outfitView(required(await read("outfits", id), "这套穿搭已不存在。"));
      const all = await read("outfits");
      return Promise.all(all.sort((a, b) => b.created_at.localeCompare(a.created_at)).map(outfitView));
    }
    if (resource === "tryon" && id === "tasks") {
      if (method === "POST") return createPreview(body);
      const outfit = required((await read("outfits")).find(item => item.tryon_task?.id === operation), "本机预览已不存在。");
      return taskView(outfit.tryon_task);
    }
    if (resource === "stories") return storyRoute(method, id, operation, body);
    if (resource === "story-generations") return required(await read("generations", id), "本机草稿已不存在。");
    throw new Error("这个操作在本机衣橱中不可用。");
  }

  async function publish(id, info) {
    const publication = await write(["publications"], async store => {
      const publications = store("publications");
      const existing = await result(publications.get(id));
      if (existing) return existing;
      const pending = { id, token: randomId(32) };
      await result(publications.put(pending));
      return pending;
    });
    const body = new FormData();
    body.append("publication_token", publication.token);
    body.append("kind", info.kind);
    body.append("title", info.title);
    body.append("file", info.blob, "preview.jpg");
    if (info.kind === "clothing") {
      body.append("category", info.category);
      body.append("color", info.color);
    }
    if (info.isTryOn) body.append("is_tryon", "true");
    const response = await fetch("/api/public/wardrobe", { method: "POST", body });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "公开失败，已保留本机内容。");
    await save("publications", { ...publication, publicId: payload.data.id });
    return payload.data;
  }

  async function withdraw(publication) {
    const response = await fetch("/api/public/wardrobe/" + encodeURIComponent(publication.publicId), {
      method: "DELETE", headers: { "X-Publication-Token": publication.token },
    });
    if (!response.ok && response.status !== 404) throw new Error("未能撤回，请稍后重试。");
    await write(["publications"], store => result(store("publications").delete(publication.id)));
  }

  window.LocalWardrobe = {
    request, makePreview, saveTryOn, saveStoryImage, publish, withdraw,
    publication: id => read("publications", id),
  };
})();

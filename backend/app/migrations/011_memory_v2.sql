-- 穿搭记忆 2.0「北极极光水彩记忆馆」：story 卡片化字段
ALTER TABLE stories ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stories ADD COLUMN mood INTEGER CHECK(mood IS NULL OR mood BETWEEN 1 AND 3);
ALTER TABLE stories ADD COLUMN character TEXT CHECK(character IS NULL OR character IN ('niannian','xiaoshan'));
ALTER TABLE stories ADD COLUMN status TEXT NOT NULL DEFAULT 'ready' CHECK(status IN ('generating','ready','failed'));
ALTER TABLE stories ADD COLUMN image_url TEXT;

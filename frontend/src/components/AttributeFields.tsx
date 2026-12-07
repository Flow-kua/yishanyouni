import { Attrs, Category, colorGroups, fits, materials, occasions, patterns, seasons, styleTags } from '../types';

// 子分类：仅下装/配饰需要
const SUB_BY_CATEGORY: Record<string, readonly string[]> = {
  '下装': ['长裤', '短裤', '短裙', '长裙'],
  '配饰': ['手链', '项链', '腰带', '腿链', '脚链', '戒指'],
};

// 从识别建议或衣物记录里抽出扩展属性，未知项归一成 null（多值归一成空数组）。
export function attrsFrom(source?: Partial<Attrs> | null): Attrs {
  return {
    sub_category: source?.sub_category ?? null,
    material: source?.material ?? null,
    pattern: source?.pattern ?? null,
    style: source?.style ?? [],
    season: source?.season ?? [],
    occasion: source?.occasion ?? [],
    fit: source?.fit ?? null,
    color_group: source?.color_group ?? null,
  };
}

function Select({ label, options, value, onChange }: { label: string; options: readonly string[]; value: string; onChange: (v: string | null) => void }) {
  return <label>{label}<select aria-label={label} value={value} onChange={e => onChange(e.target.value || null)}><option value="">未知</option>{options.map(o => <option key={o} value={o}>{o}</option>)}</select></label>;
}

function Chips({ label, options, values, onToggle }: { label: string; options: readonly string[]; values?: string[] | null; onToggle: (v: string) => void }) {
  const cur = values ?? [];
  return <div className="attr-field"><span className="attr-label">{label}</span><div className="chips">{options.map(o => <button type="button" key={o} className={cur.includes(o) ? 'chip on' : 'chip'} onClick={() => onToggle(o)}>{o}</button>)}</div></div>;
}

export function AttributeFields({ value, onChange, category }: { value: Attrs; onChange: (patch: Partial<Attrs>) => void; category?: Category }) {
  const toggle = (key: 'style' | 'season' | 'occasion', v: string) => {
    const cur = (value[key] as string[] | null | undefined) ?? [];
    const next = cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v];
    onChange({ [key]: next } as Partial<Attrs>);
  };
  const pick = (key: 'material' | 'pattern' | 'fit' | 'color_group' | 'sub_category', v: string | null) => onChange({ [key]: v } as Partial<Attrs>);
  const subOptions = category ? (SUB_BY_CATEGORY[category] || []) : [];
  return <>
    {subOptions.length > 0 && <div className="form-row">
      <Select label="子分类" options={subOptions} value={value.sub_category ?? ''} onChange={v => pick('sub_category', v)} />
    </div>}
    <div className="form-row">
      <Select label="材质" options={materials} value={value.material ?? ''} onChange={v => pick('material', v)} />
      <Select label="图案" options={patterns} value={value.pattern ?? ''} onChange={v => pick('pattern', v)} />
    </div>
    <div className="form-row">
      <Select label="版型" options={fits} value={value.fit ?? ''} onChange={v => pick('fit', v)} />
      <Select label="标准色" options={colorGroups} value={value.color_group ?? ''} onChange={v => pick('color_group', v)} />
    </div>
    <Chips label="风格（可多选）" options={styleTags} values={value.style} onToggle={v => toggle('style', v)} />
    <Chips label="季节（可多选）" options={seasons} values={value.season} onToggle={v => toggle('season', v)} />
    <Chips label="场合（可多选）" options={occasions} values={value.occasion} onToggle={v => toggle('occasion', v)} />
  </>;
}

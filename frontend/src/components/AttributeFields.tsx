import { Attrs, colorGroups, fits, materials, occasions, patterns, seasons, styleTags } from '../types';

// 从识别建议或衣物记录里抽出扩展属性，未知项归一成 null（多值归一成空数组）。
export function attrsFrom(source?: Partial<Attrs> | null): Attrs {
  return {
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

export function AttributeFields({ value, onChange }: { value: Attrs; onChange: (patch: Partial<Attrs>) => void }) {
  const toggle = (key: 'style' | 'season' | 'occasion', v: string) => {
    const cur = (value[key] as string[] | null | undefined) ?? [];
    const next = cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v];
    onChange({ [key]: next } as Partial<Attrs>);
  };
  const pick = (key: 'material' | 'pattern' | 'fit' | 'color_group', v: string | null) => onChange({ [key]: v } as Partial<Attrs>);
  return <>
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

type Props = {
  models: string[];
  value: string;
  disabled: boolean;
  onChange: (id: string) => void;
};

export default function ModelPicker({ models, value, disabled, onChange }: Props) {
  const loaded = models.length > 0;
  const missing = value && !models.includes(value);
  return <div className="model-field">
    <select id="model-id" value={value} disabled={disabled || !loaded}
      onChange={e => onChange(e.target.value)}>
      {!value && <option disabled value="">{loaded ? '请选择模型' : '请先获取可用模型'}</option>}
      {missing && <option disabled value={value}>{value}{loaded ? '（不在当前列表中）' : ''}</option>}
      {models.map(id => <option key={id} value={id}>{id}</option>)}
    </select>
    {loaded && <p className="model-hint">已获取 {models.length} 个可用模型。</p>}
  </div>;
}

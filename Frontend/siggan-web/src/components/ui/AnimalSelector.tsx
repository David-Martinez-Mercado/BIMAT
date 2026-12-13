import React from 'react';
import Select from './Select';
import Badge from './Badge';

export interface AnimalOption {
  id: string;
  areteNacional: string;
  nombre?: string | null;
  raza: string;
  sexo: 'MACHO' | 'HEMBRA';
  irisHash?: string | null;
}

interface AnimalSelectorProps {
  animales: AnimalOption[];
  value: string;
  onChange: (value: string) => void;
  label?: string;
  showIrisStatus?: boolean;
}

const AnimalSelector: React.FC<AnimalSelectorProps> = ({ animales, value, onChange, label = 'Animal', showIrisStatus = false }) => {
  const selected = animales.find(a => a.id === value);

  return (
    <div>
      <Select label={label} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">— Seleccionar animal —</option>
        {animales.map(a => (
          <option key={a.id} value={a.id}>
            {a.areteNacional} — {a.nombre || a.raza} ({a.sexo}){showIrisStatus && a.irisHash ? ' 🔒' : ''}
          </option>
        ))}
      </Select>
      {selected && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <span className="font-semibold text-slate-800">{selected.nombre || 'Sin nombre'}</span>
          <span className="text-slate-300">·</span>
          <span className="text-slate-600">{selected.raza}</span>
          {showIrisStatus && (
            <Badge variant={selected.irisHash ? 'primary' : 'neutral'}>
              {selected.irisHash ? 'Iris registrado' : 'Sin iris'}
            </Badge>
          )}
        </div>
      )}
    </div>
  );
};

export default AnimalSelector;

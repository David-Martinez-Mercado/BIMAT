import React, { useEffect, useState } from 'react';
import { getPropietarios } from '../services/api';
import { Search, Users, MapPin, ShieldOff } from 'lucide-react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import EmptyState from '../components/ui/EmptyState';
import { SkeletonCard } from '../components/ui/Skeleton';

const PropietariosPage: React.FC = () => {
  const [propietarios, setPropietarios] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [buscar, setBuscar] = useState('');
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await getPropietarios({ buscar: buscar || undefined });
        setPropietarios(Array.isArray(res.data) ? res.data : res.data.data || []);
      } catch (e: any) {
        if (e.response?.status === 403) setDenied(true);
        console.error(e);
      }
      finally { setLoading(false); }
    };
    fetch();
  }, [buscar]);

  if (denied) {
    return (
      <EmptyState
        icon={ShieldOff}
        title="Acceso restringido"
        description="Solo los administradores pueden ver el listado de propietarios."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Propietarios</h1>
        <p className="text-slate-500 text-sm mt-0.5">{propietarios.length} propietarios registrados</p>
      </div>

      <Card padding="sm">
        <Input
          value={buscar}
          onChange={e => setBuscar(e.target.value)}
          placeholder="Buscar por nombre, CURP o municipio..."
          icon={<Search size={18} />}
        />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
        ) : propietarios.length === 0 ? (
          <div className="col-span-full">
            <EmptyState icon={Users} title="No se encontraron propietarios" />
          </div>
        ) : (
          propietarios.map((p: any) => (
            <Card key={p.id} hoverable padding="md">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 font-bold text-lg shrink-0">
                  {p.nombre?.[0]}{p.apellidos?.[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-slate-900 truncate">{p.nombre} {p.apellidos}</h3>
                  <div className="flex items-center gap-1 text-sm text-slate-500 mt-1"><MapPin size={14} /> {p.municipio}</div>
                  {p.curp && <p className="text-xs text-slate-400 mt-1 font-mono">{p.curp}</p>}
                  {p.telefono && <p className="text-xs text-slate-400">{p.telefono}</p>}
                </div>
              </div>
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-1 text-sm text-emerald-600 font-medium"><Users size={14} /> {p.totalAnimales || 0} animales</div>
                <span className="text-xs text-slate-400">{p.totalUpps || 0} UPPs</span>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

export default PropietariosPage;

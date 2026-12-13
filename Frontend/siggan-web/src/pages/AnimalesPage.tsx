import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAnimales, getUPPs } from '../services/api';
import { Search, Plus, Filter, X, Fingerprint, Bug } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import DataTable, { DataTableColumn } from '../components/ui/DataTable';

const RAZAS = ['Hereford', 'Angus', 'Charolais', 'Simmental', 'Brahman', 'Beefmaster', 'Brangus', 'Criollo', 'Holstein', 'Suizo'];

const ESTATUS: Record<string, { variant: BadgeVariant; label: string }> = {
  SANO:         { variant: 'success', label: 'Sano' },
  EN_PRUEBA:    { variant: 'warning', label: 'En prueba' },
  REACTOR:      { variant: 'danger',  label: 'Reactor' },
  CUARENTENADO: { variant: 'danger',  label: 'Cuarentena' },
};

const AnimalesPage: React.FC = () => {
  const navigate = useNavigate();
  const [animales, setAnimales] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [loading, setLoading] = useState(true);
  const [buscar, setBuscar] = useState('');
  const [filtroRaza, setFiltroRaza] = useState('');
  const [filtroSexo, setFiltroSexo] = useState('');
  const [filtroEstatus, setFiltroEstatus] = useState('');
  const [filtroUpp, setFiltroUpp] = useState('');
  const [upps, setUpps] = useState<any[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [searchInput, setSearchInput] = useState('');

  // Lista de UPPs para el filtro "rancho" — ya viene acotada por rol desde el backend:
  // un PRODUCTOR solo recibe las suyas, un ADMIN/MVZ las recibe todas.
  useEffect(() => { getUPPs().then(r => setUpps(r.data || [])).catch(() => setUpps([])); }, []);

  const fetchAnimales = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: 15 };
      if (buscar)        params.buscar  = buscar;
      if (filtroRaza)    params.raza    = filtroRaza;
      if (filtroSexo)    params.sexo    = filtroSexo;
      if (filtroEstatus) params.estatus = filtroEstatus;
      if (filtroUpp)     params.uppId   = filtroUpp;
      const res = await getAnimales(params);
      setAnimales(res.data.data);
      setTotal(res.data.total);
      setTotalPaginas(res.data.totalPaginas);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [page, buscar, filtroRaza, filtroSexo, filtroEstatus, filtroUpp]);

  useEffect(() => { fetchAnimales(); }, [fetchAnimales]);

  useEffect(() => {
    const t = setTimeout(() => { setBuscar(searchInput); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const activeFilters = [filtroRaza, filtroSexo, filtroEstatus, filtroUpp].filter(Boolean).length;

  const clearFilters = () => { setFiltroRaza(''); setFiltroSexo(''); setFiltroEstatus(''); setFiltroUpp(''); setPage(1); };

  const columns: DataTableColumn<any>[] = [
    {
      key: 'arete', header: 'Arete', render: a => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-sm font-bold text-emerald-600">{a.areteNacional}</span>
          {a.irisHash && <span title="Iris registrado"><Fingerprint size={12} className="text-emerald-400" /></span>}
        </div>
      )
    },
    { key: 'nombre', header: 'Nombre', render: a => a.nombre || <span className="text-slate-300">—</span> },
    {
      key: 'raza', header: 'Raza / Sexo', render: a => (
        <span>{a.raza}<span className="text-slate-400 ml-1.5">{a.sexo === 'MACHO' ? '♂' : '♀'}</span></span>
      )
    },
    {
      key: 'estatus', header: 'Estatus', render: a => {
        const est = ESTATUS[a.estatusSanitario];
        return est ? <Badge variant={est.variant} dot>{est.label}</Badge> : <span className="text-slate-300 text-sm">—</span>;
      }
    },
    { key: 'propietario', header: 'Propietario', render: a => `${a.propietario?.nombre || ''} ${a.propietario?.apellidos || ''}`.trim() || <span className="text-slate-300">—</span> },
    {
      key: 'upp', header: 'UPP', render: a => (
        <div>
          <p className="text-slate-700">{a.upp?.nombre}</p>
          <p className="text-xs text-slate-400">{a.upp?.municipio}</p>
        </div>
      )
    },
  ];

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Animales</h1>
          <p className="text-slate-500 text-sm mt-0.5">{loading ? '…' : total} animales registrados</p>
        </div>
        <Button variant="primary" icon={<Plus size={18} />} onClick={() => navigate('/animales/nuevo')} className="self-start sm:self-auto">
          Registrar Animal
        </Button>
      </div>

      {/* Search + filters */}
      <Card padding="sm" className="space-y-3">
        <div className="flex gap-2">
          <Input
            containerClassName="flex-1"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Buscar por arete, nombre o RFID..."
            icon={<Search size={17} />}
          />
          <Button
            variant={showFilters || activeFilters > 0 ? 'primary' : 'secondary'}
            icon={<Filter size={16} />}
            onClick={() => setShowFilters(!showFilters)}
            className="relative"
          >
            <span className="hidden sm:inline">Filtros</span>
            {activeFilters > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-white text-emerald-700 text-[10px] font-bold rounded-full flex items-center justify-center shadow-sm">{activeFilters}</span>
            )}
          </Button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
            <Select value={filtroUpp} onChange={e => { setFiltroUpp(e.target.value); setPage(1); }}>
              <option value="">Todos los ranchos</option>
              {upps.map((u: any) => <option key={u.id} value={u.id}>{u.nombre} ({u.claveUPP})</option>)}
            </Select>
            <Select value={filtroRaza} onChange={e => { setFiltroRaza(e.target.value); setPage(1); }}>
              <option value="">Todas las razas</option>
              {RAZAS.map(r => <option key={r} value={r}>{r}</option>)}
            </Select>
            <Select value={filtroSexo} onChange={e => { setFiltroSexo(e.target.value); setPage(1); }}>
              <option value="">Ambos sexos</option>
              <option value="MACHO">♂ Machos</option>
              <option value="HEMBRA">♀ Hembras</option>
            </Select>
            <Select value={filtroEstatus} onChange={e => { setFiltroEstatus(e.target.value); setPage(1); }}>
              <option value="">Todos los estatus</option>
              <option value="SANO">Sano</option>
              <option value="EN_PRUEBA">En prueba</option>
              <option value="REACTOR">Reactor</option>
              <option value="CUARENTENADO">Cuarentenado</option>
            </Select>
            {activeFilters > 0 && (
              <button onClick={clearFilters} className="sm:col-span-4 text-xs text-slate-500 hover:text-red-500 flex items-center gap-1 transition-colors w-fit">
                <X size={12} /> Limpiar filtros
              </button>
            )}
          </div>
        )}
      </Card>

      {/* Table */}
      <DataTable
        columns={columns}
        data={animales}
        loading={loading}
        keyExtractor={a => a.id}
        onRowClick={a => navigate(`/animales/${a.id}`)}
        emptyState={<EmptyState icon={Bug} title="No se encontraron animales" description="Ajusta los filtros o registra un nuevo animal." />}
        pagination={{ page, totalPages: totalPaginas, total, itemLabel: 'animales', onPageChange: setPage }}
        mobileCard={a => {
          const est = ESTATUS[a.estatusSanitario];
          return (
            <button
              onClick={() => navigate(`/animales/${a.id}`)}
              className="w-full text-left bg-white rounded-xl border border-slate-200 shadow-[var(--shadow-card)] p-4 hover-elevate transition-all duration-200">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="font-mono font-bold text-emerald-600 text-base">{a.areteNacional}</span>
                  {a.irisHash && <Fingerprint size={12} className="inline ml-2 text-emerald-400" />}
                  {a.nombre && <p className="text-sm text-slate-700 font-medium mt-0.5">{a.nombre}</p>}
                </div>
                {est && <Badge variant={est.variant} dot>{est.label}</Badge>}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>{a.raza}</span>
                <span>{a.sexo === 'MACHO' ? '♂ Macho' : '♀ Hembra'}</span>
                {a.propietario && <span>{a.propietario.nombre} {a.propietario.apellidos}</span>}
                {a.upp && <span>{a.upp.municipio}</span>}
              </div>
            </button>
          );
        }}
      />
    </div>
  );
};

export default AnimalesPage;

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getNotificaciones, marcarAlertaIotLeida } from '../services/api';
import { BellOff, ChevronRight } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { cn } from '../utils/cn';

const SEV_BORDER: Record<string, string> = {
  BAJA: 'border-l-4 border-l-blue-400',
  MEDIA: 'border-l-4 border-l-amber-400',
  ALTA: 'border-l-4 border-l-amber-500',
  CRITICA: 'border-l-4 border-l-red-500',
};
const TIPO_VARIANT: Record<string, BadgeVariant> = {
  IOT: 'neutral', MARKETPLACE: 'success', SENASICA: 'info', SANITARIO: 'danger',
};

const NotificacionesPage: React.FC = () => {
  const navigate = useNavigate();
  const [notifs, setNotifs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [noLeidas, setNoLeidas] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<string>('TODAS');

  const fetchNotifs = async () => {
    setLoading(true);
    try {
      const res = await getNotificaciones();
      setNotifs(res.data.notificaciones || []);
      setTotal(res.data.total || 0);
      setNoLeidas(res.data.noLeidas || 0);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchNotifs(); }, []);

  const marcarIoTLeida = async (id: string) => {
    try { await marcarAlertaIotLeida(id); fetchNotifs(); } catch (e) { /* */ }
  };

  const filtradas = filtro === 'TODAS' ? notifs : filtro === 'NO_LEIDAS' ? notifs.filter(n => !n.leida) : notifs.filter(n => n.tipo === filtro);
  const tipos = ['TODAS', 'NO_LEIDAS', 'IOT', 'MARKETPLACE', 'SENASICA', 'SANITARIO'];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Notificaciones</h1>
        <p className="text-slate-500 text-sm mt-0.5">{noLeidas > 0 ? `${noLeidas} sin leer de ${total} total` : 'Todas al día'}</p>
      </div>

      {/* Filtros */}
      <div className="flex gap-2 flex-wrap">
        {tipos.map(t => (
          <button key={t} onClick={() => setFiltro(t)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
              filtro === t ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            )}>
            {t === 'TODAS' ? 'Todas' : t === 'NO_LEIDAS' ? `Sin leer (${noLeidas})` : t}
          </button>
        ))}
      </div>

      {/* Lista */}
      {loading ? (
        <div className="text-center text-slate-400 py-12">Cargando...</div>
      ) : filtradas.length === 0 ? (
        <EmptyState icon={BellOff} title={filtro === 'NO_LEIDAS' ? 'No tienes notificaciones sin leer' : 'No hay notificaciones'} />
      ) : (
        <div className="space-y-2">
          {filtradas.map((n: any) => (
            <Card
              key={n.id}
              padding="md"
              hoverable
              className={cn(n.leida ? 'opacity-60' : SEV_BORDER[n.severidad] || '')}
              onClick={() => navigate(n.accion)}
            >
              <div className="flex items-start gap-3">
                <span className="text-xl mt-0.5">{n.icono}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-medium text-sm text-slate-800">{n.titulo}</span>
                    <Badge variant={TIPO_VARIANT[n.tipo] || 'neutral'}>{n.tipo}</Badge>
                    {!n.leida && <span className="w-2 h-2 rounded-full bg-red-500" />}
                  </div>
                  <p className="text-sm text-slate-600">{n.mensaje}</p>
                  <p className="text-xs text-slate-400 mt-1">{new Date(n.fecha).toLocaleString('es-MX')}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!n.leida && n.tipo === 'IOT' && (
                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); marcarIoTLeida(n.id); }}>Leída</Button>
                  )}
                  <ChevronRight size={16} className="text-slate-400" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
export default NotificacionesPage;

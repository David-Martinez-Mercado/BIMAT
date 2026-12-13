import React, { useState } from 'react';
import { busquedaGlobal, busquedaHistorial, getAuditoria } from '../services/api';
import { Search, Bug, Users, MapPin, ShieldCheck, Shield, ChevronDown, ChevronUp, RefreshCw, SearchX } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Tabs from '../components/ui/Tabs';
import EmptyState from '../components/ui/EmptyState';

const ESTATUS_VARIANT: Record<string, BadgeVariant> = { SANO: 'success', REACTOR: 'danger' };
const RESULTADO_VARIANT: Record<string, BadgeVariant> = { POSITIVO: 'danger', NEGATIVO: 'success' };

const BusquedaPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [resultados, setResultados] = useState<any>(null);
  const [historial, setHistorial] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [modo, setModo] = useState<'global' | 'historial'>('global');
  const [blockchainData, setBlockchainData] = useState<any>(null);
  const [blockchainLoading, setBlockchainLoading] = useState(false);
  const [expandido, setExpandido] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.length < 2) return;
    setLoading(true);
    setHistorial(null);
    setResultados(null);
    setBlockchainData(null);
    try {
      if (modo === 'historial') {
        const res = await busquedaHistorial(query);
        setHistorial(res.data);
        if (res.data?.animal?.id) {
          setBlockchainLoading(true);
          try {
            const bc = await getAuditoria('animal', res.data.animal.id);
            setBlockchainData(bc.data);
          } catch { /* sin blockchain */ }
          setBlockchainLoading(false);
        }
      } else {
        const res = await busquedaGlobal(query);
        setResultados(res.data);
      }
    } catch (error: any) {
      if (error.response?.status === 404) {
        setHistorial(null);
        setResultados(null);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <h1 className="text-2xl font-bold text-slate-900">Búsqueda</h1>

      <Tabs
        tabs={[
          { key: 'global', label: 'Búsqueda General', icon: Search },
          { key: 'historial', label: 'Consultar Historial por Arete', icon: ShieldCheck },
        ]}
        active={modo}
        onChange={k => { setModo(k as 'global' | 'historial'); setHistorial(null); setResultados(null); }}
      />

      <form onSubmit={handleSearch}>
        <div className="flex gap-3">
          <Input
            containerClassName="flex-1"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={modo === 'historial' ? 'Ingresa el número de arete, RFID o arete de exportación...' : 'Buscar por arete, nombre, CURP, municipio, raza...'}
            icon={<Search size={18} />}
            autoFocus
          />
          <Button type="submit" variant="primary" disabled={loading || query.length < 2} loading={loading}>
            {loading ? 'Buscando...' : 'Buscar'}
          </Button>
        </div>
        {modo === 'historial' && (
          <p className="text-sm text-slate-500 mt-2">Consulta el historial sanitario completo de un animal para verificar su estado de salud antes de comprarlo.</p>
        )}
      </form>

      {/* Historial por arete */}
      {historial && (
        <div className="space-y-5">
          <Card padding="lg">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{historial.animal.nombre || 'Sin nombre'}</h3>
                <p className="text-emerald-600 font-mono font-medium">{historial.animal.areteNacional}</p>
                {historial.animal.areteExportacion && <p className="text-blue-600 font-mono text-sm">Exp: {historial.animal.areteExportacion}</p>}
              </div>
              <Badge variant={ESTATUS_VARIANT[historial.animal.estatusSanitario] || 'warning'} dot>
                {historial.animal.estatusSanitario}
              </Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
              <div><p className="text-xs text-slate-500">Raza</p><p className="font-medium text-slate-800">{historial.animal.raza}</p></div>
              <div><p className="text-xs text-slate-500">Sexo</p><p className="font-medium text-slate-800">{historial.animal.sexo === 'MACHO' ? '♂ Macho' : '♀ Hembra'}</p></div>
              <div><p className="text-xs text-slate-500">Peso</p><p className="font-medium text-slate-800">{historial.animal.peso ? `${historial.animal.peso.toFixed(1)} kg` : '—'}</p></div>
              <div><p className="text-xs text-slate-500">Nacimiento</p><p className="font-medium text-slate-800">{new Date(historial.animal.fechaNacimiento).toLocaleDateString('es-MX')}</p></div>
            </div>

            <div className="bg-slate-50 rounded-lg p-4">
              <p className="text-sm text-slate-500">Propietario actual</p>
              <p className="font-medium text-slate-800">{historial.animal.propietario.nombre} {historial.animal.propietario.apellidos}</p>
              <p className="text-sm text-slate-400">{historial.animal.propietario.municipio} • Tel: {historial.animal.propietario.telefono || 'No disponible'}</p>
              <p className="text-sm text-slate-400 mt-1">UPP: {historial.animal.upp.nombre} ({historial.animal.upp.claveUPP})</p>
            </div>
          </Card>

          {/* Resumen de salud */}
          <Card padding="lg">
            <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <ShieldCheck size={20} className="text-emerald-600" /> Resumen de Salud
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-slate-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-slate-900">{historial.resumenSalud.totalPruebasTB}</p>
                <p className="text-xs text-slate-500">Pruebas TB</p>
                {historial.resumenSalud.ultimaPruebaTB && (
                  <p className={`text-xs mt-1 font-medium ${historial.resumenSalud.ultimaPruebaTB.resultado === 'NEGATIVO' ? 'text-emerald-600' : 'text-red-600'}`}>
                    Última: {historial.resumenSalud.ultimaPruebaTB.resultado}
                  </p>
                )}
              </div>
              <div className="bg-slate-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-slate-900">{historial.resumenSalud.totalPruebasBR}</p>
                <p className="text-xs text-slate-500">Pruebas BR</p>
                {historial.resumenSalud.ultimaPruebaBR && (
                  <p className={`text-xs mt-1 font-medium ${historial.resumenSalud.ultimaPruebaBR.resultado === 'NEGATIVO' ? 'text-emerald-600' : 'text-red-600'}`}>
                    Última: {historial.resumenSalud.ultimaPruebaBR.resultado}
                  </p>
                )}
              </div>
              <div className="bg-slate-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-slate-900">{historial.resumenSalud.totalVacunas}</p>
                <p className="text-xs text-slate-500">Vacunas</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-slate-900">{historial.resumenSalud.totalEventos}</p>
                <p className="text-xs text-slate-500">Total Eventos</p>
              </div>
            </div>
          </Card>

          {/* Historial completo */}
          <Card padding="lg">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Historial Sanitario Completo</h3>
            <div className="space-y-2">
              {historial.animal.eventos.map((e: any, i: number) => (
                <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <span className="font-medium text-sm text-slate-700">{e.tipo.replace('_', ' ')}</span>
                    {e.descripcion && <span className="text-sm text-slate-500 ml-2">— {e.descripcion}</span>}
                    {e.resultado && (
                      <Badge variant={RESULTADO_VARIANT[e.resultado] || 'neutral'} className="ml-2">{e.resultado}</Badge>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">{new Date(e.fecha).toLocaleDateString('es-MX')}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Eventos Blockchain */}
          {blockchainLoading && (
            <Card padding="lg" className="flex items-center gap-3 text-slate-400 text-sm">
              <RefreshCw size={16} className="animate-spin" /> Cargando registros blockchain...
            </Card>
          )}
          {blockchainData && (
            <Card padding="lg" className="border-violet-100">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Shield size={20} className="text-violet-600" /> Registros Blockchain
                </h3>
                <span className="text-xs bg-violet-50 text-violet-600 px-2 py-1 rounded-full font-medium">
                  {blockchainData.totalRegistros} bloques
                </span>
              </div>
              {blockchainData.historialBloques?.length > 0 ? (
                <div className="space-y-2">
                  {blockchainData.historialBloques.map((b: any, i: number) => (
                    <div key={b.id} className="border border-slate-100 rounded-lg overflow-hidden">
                      <button
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-violet-50 text-left transition-colors"
                        onClick={() => setExpandido(expandido === b.id ? null : b.id)}>
                        <div className="w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center text-xs font-bold text-violet-700 shrink-0">
                          #{i + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold bg-violet-50 text-violet-700 px-2 py-0.5 rounded">{b.tipoRegistro}</span>
                            <span className="text-xs text-slate-500 font-mono truncate">{b.hashActual?.slice(0, 16)}...</span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{new Date(b.timestamp).toLocaleString('es-MX')}</p>
                        </div>
                        {expandido === b.id ? <ChevronUp size={15} className="text-slate-400 shrink-0" /> : <ChevronDown size={15} className="text-slate-400 shrink-0" />}
                      </button>
                      {expandido === b.id && (
                        <div className="border-t border-slate-100 px-4 py-3 bg-slate-50 space-y-1.5 text-xs font-mono">
                          {[
                            ['hashActual', b.hashActual],
                            ['hashAnterior', b.hashAnterior],
                            ['hashFinal', b.hashFinal],
                          ].map(([lbl, val]) => (
                            <div key={lbl} className="flex gap-2">
                              <span className="text-slate-400 w-28 shrink-0">{lbl}:</span>
                              <span className="text-slate-700 break-all">{val}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400 text-center py-4">Sin bloques blockchain registrados</p>
              )}

              {blockchainData.logsIntegridad?.length > 0 && (
                <div className="mt-4">
                  <p className="text-sm font-semibold text-red-700 mb-2 flex items-center gap-1">
                    <span>⚠️</span> Alertas de integridad ({blockchainData.logsIntegridad.length})
                  </p>
                  <div className="space-y-1.5">
                    {blockchainData.logsIntegridad.map((log: any) => (
                      <div key={log.id} className="text-xs bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-red-700">
                        <span className="font-semibold">{log.tipoAlerta}</span>
                        {log.detalles && <span className="ml-2 text-red-500">{log.detalles}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* Búsqueda global */}
      {resultados && (
        <div className="space-y-5">
          <p className="text-sm text-slate-500">{resultados.totalResultados} resultados para "{resultados.termino}"</p>

          {resultados.resultados.animales.data.length > 0 && (
            <Card padding="md">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900 mb-3">
                <Bug size={20} className="text-emerald-600" /> Animales ({resultados.resultados.animales.total})
              </h3>
              <div className="space-y-2">
                {resultados.resultados.animales.data.map((a: any) => (
                  <div key={a.id} onClick={() => setQuery(a.areteNacional)}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-emerald-50 cursor-pointer transition-colors">
                    <div>
                      <span className="font-mono text-emerald-600 font-medium">{a.areteNacional}</span>
                      <span className="text-slate-500 ml-2">{a.nombre} • {a.raza} • {a.sexo === 'MACHO' ? '♂' : '♀'}</span>
                    </div>
                    <span className="text-sm text-slate-400">{a.propietario?.nombre} {a.propietario?.apellidos} • {a.propietario?.municipio}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {resultados.resultados.propietarios.data.length > 0 && (
            <Card padding="md">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900 mb-3">
                <Users size={20} className="text-blue-600" /> Propietarios ({resultados.resultados.propietarios.total})
              </h3>
              <div className="space-y-2">
                {resultados.resultados.propietarios.data.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <span className="font-medium text-slate-800">{p.nombre} {p.apellidos}</span>
                    <span className="text-sm text-slate-400">{p.municipio} • {p._count?.animales} animales</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {resultados.resultados.upps.data.length > 0 && (
            <Card padding="md">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900 mb-3">
                <MapPin size={20} className="text-amber-600" /> UPPs ({resultados.resultados.upps.total})
              </h3>
              <div className="space-y-2">
                {resultados.resultados.upps.data.map((u: any) => (
                  <div key={u.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div><span className="font-mono text-amber-600">{u.claveUPP}</span><span className="text-slate-500 ml-2">{u.nombre}</span></div>
                    <span className="text-sm text-slate-400">{u.municipio} • {u._count?.animales} animales</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {resultados.totalResultados === 0 && <EmptyState icon={SearchX} title="No se encontraron resultados" />}
        </div>
      )}
    </div>
  );
};

export default BusquedaPage;

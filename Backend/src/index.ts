import express from 'express';
import adminRoutes from './routes/admin';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import documentosRoutes from './routes/documentos';

dotenv.config();

import authRoutes from './routes/auth';
import animalesRoutes from './routes/animales';
import propietariosRoutes from './routes/propietarios';
import uppsRoutes from './routes/upps';
import dashboardRoutes from './routes/dashboard';
import eventosRoutes from './routes/eventos';
import aretesRoutes from './routes/aretes';
import busquedaRoutes from './routes/busqueda';
import marketplaceRoutes from './routes/marketplace';
import formulariosRoutes from './routes/formularios';
import iotRoutes from './routes/iot';
import biometriaRoutes from './routes/biometria';
import swaggerRoutes from './routes/swagger';
import { errorHandler } from './middleware/errorHandler';
import generarDocumentosRoutes from './routes/generarDocumentos';
import cuarentenaRoutes from './routes/cuarentena';
import blockchainRoutes from './routes/blockchain';

function validarEnvSeguridad(): void {
  const advertencias: string[] = [];
  if (!process.env.BLOCKCHAIN_SALT) {
    advertencias.push('BLOCKCHAIN_SALT no configurada — integridad de blockchain comprometida');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'siggan-secret-key-2026') {
    advertencias.push('JWT_SECRET usa valor por defecto — riesgo de suplantación de tokens');
  }
  if (advertencias.length > 0) {
    if (process.env.NODE_ENV === 'production') {
      console.error('[SIGGAN] VARIABLES DE SEGURIDAD NO CONFIGURADAS. El servidor no puede arrancar en producción:');
      advertencias.forEach(w => console.error('  -', w));
      process.exit(1);
    } else {
      console.warn('[SIGGAN] ADVERTENCIA DE SEGURIDAD (desarrollo):');
      advertencias.forEach(w => console.warn('  -', w));
    }
  }
}

validarEnvSeguridad();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }));

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Intenta de nuevo en 15 minutos.' },
});
app.use('/api', globalLimiter);


app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use('/api/documentos', documentosRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'SIGGAN API', version: '1.0.0', timestamp: new Date().toISOString() });
});

app.use('/api/docs', swaggerRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/animales', animalesRoutes);
app.use('/api/propietarios', propietariosRoutes);
app.use('/api/upps', uppsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/eventos', eventosRoutes);
app.use('/api/aretes', aretesRoutes);
app.use('/api/busqueda', busquedaRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/formularios', formulariosRoutes);
app.use('/api/iot', iotRoutes);
app.use('/api/biometria', biometriaRoutes);
app.use('/api/generar-documentos', generarDocumentosRoutes);
app.use('/api/cuarentena', cuarentenaRoutes);
app.use('/api/blockchain', blockchainRoutes);

app.use(errorHandler);
app.use((_req, res) => { res.status(404).json({ error: 'Ruta no encontrada' }); });

app.listen(PORT, () => {
  console.log(`\n  🐄 SIGGAN API v1.0.0 | Puerto: ${PORT}\n  API: http://localhost:${PORT}/api/health\n  Docs: http://localhost:${PORT}/api/docs\n`);
});

export default app;

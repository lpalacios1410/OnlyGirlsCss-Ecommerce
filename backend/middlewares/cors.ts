import cors from 'cors';

// Orígenes explícitos del frontend. Los entornos de despliegue deben definir
// FRONTEND_URL (y opcionalmente ALLOWED_ORIGINS, separados por coma) en vez
// de confiar en un wildcard de *.vercel.app.
const PRODUCTION_ORIGINS = [
  'https://onlygirlsccs.vercel.app',
  'https://onlygirlsccs-ecommerce-frontend.vercel.app',
];

const DEV_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:4173', // vite preview (tests E2E)
  'http://localhost:1234',
];

function getAcceptedOrigins(): string[] {
  const fromEnv = (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return [
    ...(process.env.NODE_ENV === 'production' ? PRODUCTION_ORIGINS : DEV_ORIGINS),
    ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
    ...fromEnv,
  ];
}

export const corsMiddleware = () => {
  const acceptedOrigins = getAcceptedOrigins();

  return cors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // Sin header Origin: peticiones same-origin, curl o health-checks.
      if (!origin) return callback(null, true);
      if (acceptedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });
};

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

interface AdminRecord {
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface MonthlyPaymentRecord {
  month: string; // YYYY-MM
  amount: number;
  paid: boolean;
  paidAt?: string;
  notes?: string;
}

interface ClientAccount {
  id: string;
  labName: string;
  ownerName: string;
  email: string;
  phone: string;
  planName: string;
  monthlyPrice: number;
  dueDay: number;
  isActive: boolean;
  isDemo?: boolean;
  passwordHash: string;
  mustChangePassword: boolean;
  createdAt: string;
  monthlyPayments: Record<string, MonthlyPaymentRecord>;
}

interface PlanOfferConfig {
  planName: string;
  monthlyPrice: number;
  whatsappNumber: string;
  includedItems: string[];
}

interface LabWorkspaceData {
  orders: unknown[];
  clinics: unknown[];
  couriers: unknown[];
  settings: {
    labName: string;
    clientTemplateIntro: string;
  };
  sequence: number;
}

interface DatabaseSchema {
  admin: AdminRecord | null;
  clients: ClientAccount[];
  workspaces: Record<string, LabWorkspaceData>;
  planOffer: PlanOfferConfig;
  demoSeeded?: boolean;
  demoOrdersCleared?: boolean;
}

interface SessionPayload {
  sub: string;
  role: 'admin' | 'client';
  email: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
  clientAccount?: ClientAccount;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(
  process.env.DATA_DIR?.trim() ||
    process.env.RAILWAY_VOLUME_MOUNT_PATH?.trim() ||
    path.join(process.cwd(), 'data')
);
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');

function loadOrCreateSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SECRET_FILE)) {
      const saved = fs.readFileSync(SECRET_FILE, 'utf-8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { encoding: 'utf-8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = loadOrCreateSessionSecret();

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 dias
const DEFAULT_TEMPLATE_INTRO =
  'Olá! Para agilizar o cadastro do seu pedido no laboratório, por favor preencha os dados abaixo e envie por aqui:';

const DEFAULT_PLAN_OFFER: PlanOfferConfig = {
  planName: 'Plano Mensal FRANCHI',
  monthlyPrice: 110,
  whatsappNumber: '43988633561',
  includedItems: [
    'Captura automática de pedidos por mensagem copia e cola',
    'Mensagem modelo pronta para enviar às clínicas antes do pedido',
    'Calendário completo de prazos e horários de entrega',
    'Controle financeiro liberado apenas ao finalizar cada serviço',
    'Registro de quanto o cliente pagou e quanto ficou para outra data',
    'Mensagens automáticas no WhatsApp para Clínica e Motoboy com endereço',
    'Relatórios por qualquer período com fechamento por clínica e exportação CSV',
    'Acesso individual liberado pela administração e suporte direto',
  ],
};

function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
}

function writeDailyBackupSnapshot(serializedJson: string) {
  ensureDataDir();
  const dateKey = getTodayDateKey();
  const targetFile = path.join(BACKUPS_DIR, `franchi-${dateKey}.json`);
  const tmpPath = `${targetFile}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, serializedJson, 'utf-8');
  fs.renameSync(tmpPath, targetFile);

  // Mantém os últimos 90 backups diários
  try {
    const files = fs
      .readdirSync(BACKUPS_DIR)
      .filter((f) => /^franchi-\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .sort()
      .reverse();
    for (const oldFile of files.slice(90)) {
      fs.unlinkSync(path.join(BACKUPS_DIR, oldFile));
    }
  } catch {
    // ignore cleanup error
  }
}

function ensureTodayBackupExists() {
  ensureDataDir();
  const dateKey = getTodayDateKey();
  const targetFile = path.join(BACKUPS_DIR, `franchi-${dateKey}.json`);
  if (!fs.existsSync(targetFile) && fs.existsSync(DB_FILE)) {
    try {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      writeDailyBackupSnapshot(content);
    } catch {
      // ignore
    }
  }
}

function createDemoWorkspaceData(): LabWorkspaceData {
  return {
    sequence: 100,
    settings: {
      labName: 'FRANCHI Demo',
      clientTemplateIntro: DEFAULT_TEMPLATE_INTRO,
    },
    clinics: [
      {
        id: 'demo-clinic-1',
        name: 'Odontologia Sorriso Real',
        phone: '(11) 9999-9999',
        defaultAddress: 'Av. Paulista, 1420 - Sala 804, Bela Vista',
      },
    ],
    couriers: [
      {
        id: 'demo-courier-1',
        name: 'Carlos (Motoboy Padrão)',
        phone: '(11) 9999-9999',
        isDefault: true,
      },
    ],
    orders: [],
  };
}

function seedDemoIfNeeded(db: DatabaseSchema): boolean {
  let changed = false;
  const demoEmail = 'demo@franchi.com';
  const existingDemo = db.clients.find((c) => c.email === demoEmail || c.isDemo);

  if (!db.demoSeeded && !existingDemo) {
    const currentMonth = getCurrentMonthKey();
    const demoId = 'demo-client-franchi';
    db.clients.push({
      id: demoId,
      labName: 'FRANCHI Demo',
      ownerName: 'Usuário Demonstração',
      email: demoEmail,
      phone: '(11) 9999-9999',
      planName: 'Conta Demo',
      monthlyPrice: 110,
      dueDay: 10,
      isActive: true,
      isDemo: true,
      passwordHash: hashPassword('demo123'),
      mustChangePassword: false,
      createdAt: new Date().toISOString(),
      monthlyPayments: {
        [currentMonth]: {
          month: currentMonth,
          amount: 110,
          paid: true,
          paidAt: getTodayDateKey(),
          notes: 'Conta demo interativa liberada',
        },
      },
    });
    db.workspaces[demoId] = createDemoWorkspaceData();
    db.demoSeeded = true;
    db.demoOrdersCleared = true;
    changed = true;
  } else if (!db.demoOrdersCleared && existingDemo) {
    db.workspaces[existingDemo.id] = createDemoWorkspaceData();
    db.demoSeeded = true;
    db.demoOrdersCleared = true;
    changed = true;
  }

  return changed;
}

function readDb(): DatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const empty: DatabaseSchema = {
      admin: null,
      clients: [],
      workspaces: {},
      planOffer: { ...DEFAULT_PLAN_OFFER },
      demoSeeded: false,
      demoOrdersCleared: false,
    };
    seedDemoIfNeeded(empty);
    fs.writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), 'utf-8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const db: DatabaseSchema = {
      admin: parsed.admin || null,
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      workspaces:
        parsed.workspaces && typeof parsed.workspaces === 'object' ? parsed.workspaces : {},
      planOffer: parsed.planOffer
        ? {
            planName: parsed.planOffer.planName || DEFAULT_PLAN_OFFER.planName,
            monthlyPrice:
              typeof parsed.planOffer.monthlyPrice === 'number'
                ? parsed.planOffer.monthlyPrice
                : DEFAULT_PLAN_OFFER.monthlyPrice,
            whatsappNumber:
              parsed.planOffer.whatsappNumber || DEFAULT_PLAN_OFFER.whatsappNumber,
            includedItems: Array.isArray(parsed.planOffer.includedItems)
              ? parsed.planOffer.includedItems
              : DEFAULT_PLAN_OFFER.includedItems,
          }
        : { ...DEFAULT_PLAN_OFFER },
      demoSeeded: Boolean(parsed.demoSeeded),
      demoOrdersCleared: Boolean(parsed.demoOrdersCleared),
    };
    if (seedDemoIfNeeded(db)) {
      writeDb(db);
    }
    return db;
  } catch {
    const fallback: DatabaseSchema = {
      admin: null,
      clients: [],
      workspaces: {},
      planOffer: { ...DEFAULT_PLAN_OFFER },
      demoSeeded: false,
    };
    seedDemoIfNeeded(fallback);
    return fallback;
  }
}

function writeDb(db: DatabaseSchema) {
  ensureDataDir();
  const serialized = JSON.stringify(db, null, 2);
  const tmpPath = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, serialized, 'utf-8');
  fs.renameSync(tmpPath, DB_FILE);
  writeDailyBackupSnapshot(serialized);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyConstantTimeString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signSessionToken(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    if (parsed.role !== 'admin' && parsed.role !== 'client') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeClient(client: ClientAccount, currentMonth = getCurrentMonthKey()) {
  const currentPayment = client.monthlyPayments[currentMonth];
  return {
    id: client.id,
    labName: client.labName,
    ownerName: client.ownerName,
    email: client.email,
    phone: client.phone,
    planName: client.planName,
    monthlyPrice: client.monthlyPrice,
    dueDay: client.dueDay,
    isActive: client.isActive,
    isDemo: Boolean(client.isDemo),
    mustChangePassword: client.mustChangePassword,
    createdAt: client.createdAt,
    currentMonth,
    paidCurrentMonth: Boolean(currentPayment?.paid),
    monthlyPayments: client.monthlyPayments,
  };
}

function isValidEmail(email: unknown): email is string {
  return (
    typeof email === 'string' &&
    email.trim().length >= 5 &&
    email.trim().length <= 160 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

function isValidMonthKey(month: unknown): month is string {
  return typeof month === 'string' && /^\d{4}-\d{2}$/.test(month);
}

function createEmptyWorkspace(labName: string): LabWorkspaceData {
  return {
    orders: [],
    clinics: [],
    couriers: [],
    settings: {
      labName,
      clientTemplateIntro: DEFAULT_TEMPLATE_INTRO,
    },
    sequence: 100,
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sessão não autenticada.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
    return;
  }
  req.session = payload;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.session?.role !== 'admin') {
      res.status(403).json({ error: 'Acesso restrito à ADM Master.' });
      return;
    }
    next();
  });
}

function requireActiveClient(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.session?.role !== 'client') {
      res.status(403).json({ error: 'Acesso restrito a contas de cliente.' });
      return;
    }
    const db = readDb();
    const client = db.clients.find((c) => c.id === req.session?.sub);
    if (!client) {
      res.status(401).json({ error: 'Conta não encontrada.' });
      return;
    }
    const currentMonth = getCurrentMonthKey();
    const paidCurrentMonth = Boolean(client.monthlyPayments[currentMonth]?.paid);
    if (!client.isActive) {
      res.status(403).json({
        error: 'Seu plano está suspenso. Entre em contato com a ADM Master para liberar o acesso.',
        code: 'PLAN_INACTIVE',
      });
      return;
    }
    if (!paidCurrentMonth) {
      res.status(403).json({
        error: `Pagamento de ${currentMonth} pendente. Regularize sua mensalidade com a ADM Master para continuar usando o sistema.`,
        code: 'PAYMENT_PENDING',
        currentMonth,
      });
      return;
    }
    req.clientAccount = client;
    next();
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 1. Verificar se ADM Master já está configurada (sem expor e-mail ou dados da Demo publicamente)
  app.get('/api/auth/bootstrap-status', (_req: Request, res: Response) => {
    const db = readDb();
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

    res.json({
      adminConfigured: Boolean(envPasscode || db.admin),
      envControlled: Boolean(envPasscode),
    });
  });

  // 2. Primeiro acesso: ADM Master define sua senha pela primeira vez (trava após uso)
  app.post('/api/auth/claim-admin', (req: Request, res: Response) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const db = readDb();
    if (envPasscode || db.admin) {
      res.status(403).json({ error: 'A conta ADM Master já foi configurada.' });
      return;
    }

    const { email, password } = req.body || {};
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Informe um e-mail válido para a ADM Master.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'A senha da ADM Master deve ter entre 6 e 128 caracteres.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    db.admin = {
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    writeDb(db);

    const token = signSessionToken({
      sub: 'admin_master',
      role: 'admin',
      email: normalizedEmail,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.status(201).json({
      token,
      user: {
        role: 'admin',
        email: normalizedEmail,
        envControlled: false,
      },
    });
  });

  // 3. Login único normal (identifica automaticamente ADM Master ou Cliente)
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    if (!isValidEmail(email) || typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Informe e-mail e senha válidos.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const db = readDb();
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();

    // Verifica primeiro se corresponde à ADM Master via variável de ambiente
    if (envPasscode) {
      const emailMatchesEnv = !envEmail || verifyConstantTimeString(normalizedEmail, envEmail);
      if (emailMatchesEnv && verifyConstantTimeString(password, envPasscode)) {
        const token = signSessionToken({
          sub: 'admin_master',
          role: 'admin',
          email: normalizedEmail,
          exp: Date.now() + TOKEN_TTL_MS,
        });
        res.json({
          token,
          user: { role: 'admin', email: normalizedEmail, envControlled: true },
        });
        return;
      }
    } else if (
      db.admin &&
      verifyConstantTimeString(normalizedEmail, db.admin.email) &&
      verifyPassword(password, db.admin.passwordHash)
    ) {
      const token = signSessionToken({
        sub: 'admin_master',
        role: 'admin',
        email: db.admin.email,
        exp: Date.now() + TOKEN_TTL_MS,
      });
      res.json({
        token,
        user: { role: 'admin', email: db.admin.email, envControlled: false },
      });
      return;
    }

    // Login de Cliente (incluindo conta Demo gerenciada exclusivamente pela ADM)
    const client = db.clients.find((c) => c.email === normalizedEmail);
    if (!client || !verifyPassword(password, client.passwordHash)) {
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    const currentMonth = getCurrentMonthKey();
    const paidCurrentMonth = Boolean(client.monthlyPayments[currentMonth]?.paid);

    if (!client.isActive) {
      res.status(403).json({
        error: 'Seu plano está suspenso. Solicite a liberação do acesso à ADM Master.',
        code: 'PLAN_INACTIVE',
      });
      return;
    }

    if (!paidCurrentMonth) {
      res.status(403).json({
        error: `A mensalidade de ${currentMonth} está pendente. Entre em contato com a ADM Master para liberar o acesso.`,
        code: 'PAYMENT_PENDING',
        currentMonth,
      });
      return;
    }

    // Somente no modo DEMO: limpa e restaura os dados iniciais a cada novo login
    if (client.isDemo) {
      db.workspaces[client.id] = createDemoWorkspaceData();
      writeDb(db);
    }

    const token = signSessionToken({
      sub: client.id,
      role: 'client',
      email: client.email,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.json({
      token,
      user: {
        role: 'client',
        id: client.id,
        email: client.email,
        labName: client.labName,
        ownerName: client.ownerName,
        planName: client.planName,
        dueDay: client.dueDay,
        isDemo: Boolean(client.isDemo),
        mustChangePassword: client.mustChangePassword,
        currentMonth,
        paidCurrentMonth: true,
      },
    });
  });

  // 4. Sessão atual
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const session = req.session!;
    if (session.role === 'admin') {
      const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
      res.json({
        user: {
          role: 'admin',
          email: session.email,
          envControlled: Boolean(envPasscode),
        },
      });
      return;
    }

    const db = readDb();
    const client = db.clients.find((c) => c.id === session.sub);
    if (!client) {
      res.status(401).json({ error: 'Conta não encontrada.' });
      return;
    }

    const currentMonth = getCurrentMonthKey();
    const paidCurrentMonth = Boolean(client.monthlyPayments[currentMonth]?.paid);

    if (!client.isActive) {
      res.status(403).json({
        error: 'Seu plano foi suspenso pela ADM Master.',
        code: 'PLAN_INACTIVE',
      });
      return;
    }

    if (!paidCurrentMonth) {
      res.status(403).json({
        error: `Pagamento do mês ${currentMonth} pendente.`,
        code: 'PAYMENT_PENDING',
        currentMonth,
      });
      return;
    }

    res.json({
      user: {
        role: 'client',
        id: client.id,
        email: client.email,
        labName: client.labName,
        ownerName: client.ownerName,
        planName: client.planName,
        dueDay: client.dueDay,
        isDemo: Boolean(client.isDemo),
        mustChangePassword: client.mustChangePassword,
        currentMonth,
        paidCurrentMonth: true,
      },
    });
  });

  // 5. Alterar senha (Cliente ou ADM Master)
  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || !currentPassword) {
      res.status(400).json({ error: 'Informe sua senha atual.' });
      return;
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'A nova senha deve ter entre 6 e 128 caracteres.' });
      return;
    }

    const session = req.session!;
    const db = readDb();

    if (session.role === 'admin') {
      const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
      if (envPasscode) {
        res.status(400).json({
          error: 'A senha da ADM Master está configurada via variável de ambiente ADMIN_PASSCODE.',
        });
        return;
      }
      if (!db.admin || !verifyPassword(currentPassword, db.admin.passwordHash)) {
        res.status(401).json({ error: 'Senha atual incorreta.' });
        return;
      }
      db.admin.passwordHash = hashPassword(newPassword);
      writeDb(db);
      res.json({ ok: true });
      return;
    }

    const client = db.clients.find((c) => c.id === session.sub);
    if (!client) {
      res.status(404).json({ error: 'Conta não encontrada.' });
      return;
    }
    if (!verifyPassword(currentPassword, client.passwordHash)) {
      res.status(401).json({ error: 'Senha atual incorreta.' });
      return;
    }

    client.passwordHash = hashPassword(newPassword);
    client.mustChangePassword = false;
    writeDb(db);
    res.json({ ok: true });
  });

  // 6. Oferta da aba "Assinar" (visível para usuários autenticados)
  app.get('/api/plan-offer', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const db = readDb();
    res.json({ planOffer: db.planOffer });
  });

  // ============================================================================
  // ROTAS DA ADM MASTER (Gerenciar clientes, planos, oferta Assinar e fim de mês)
  // ============================================================================

  app.put('/api/admin/plan-offer', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const { planName, monthlyPrice, whatsappNumber, includedItems } = req.body || {};
    const db = readDb();

    const priceNum = Number(monthlyPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      res.status(400).json({ error: 'Informe um valor mensal válido.' });
      return;
    }
    if (typeof whatsappNumber !== 'string' || whatsappNumber.replace(/\D/g, '').length < 10) {
      res.status(400).json({ error: 'Informe um número de WhatsApp válido com DDD.' });
      return;
    }

    const cleanItems = Array.isArray(includedItems)
      ? includedItems
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 200))
      : db.planOffer.includedItems;

    db.planOffer = {
      planName:
        typeof planName === 'string' && planName.trim()
          ? planName.trim().slice(0, 100)
          : db.planOffer.planName,
      monthlyPrice: priceNum,
      whatsappNumber: whatsappNumber.replace(/\D/g, ''),
      includedItems: cleanItems.length > 0 ? cleanItems : DEFAULT_PLAN_OFFER.includedItems,
    };
    writeDb(db);
    res.json({ planOffer: db.planOffer });
  });

  app.post('/api/admin/reset-demo', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const db = readDb();
    let demo = db.clients.find((c) => c.isDemo || c.email === 'demo@franchi.com');
    const currentMonth = getCurrentMonthKey();
    if (!demo) {
      db.demoSeeded = false;
      seedDemoIfNeeded(db);
      demo = db.clients.find((c) => c.isDemo || c.email === 'demo@franchi.com');
    } else {
      demo.isActive = true;
      demo.monthlyPayments[currentMonth] = {
        month: currentMonth,
        amount: db.planOffer.monthlyPrice,
        paid: true,
        paidAt: getTodayDateKey(),
        notes: 'Conta demo restaurada pela ADM Master',
      };
      db.workspaces[demo.id] = createDemoWorkspaceData();
    }
    writeDb(db);
    res.json({ ok: true, client: demo ? sanitizeClient(demo, currentMonth) : null });
  });

  app.get('/api/admin/clients', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const db = readDb();
    const currentMonth = getCurrentMonthKey();
    res.json({
      currentMonth,
      clients: db.clients.map((c) => sanitizeClient(c, currentMonth)),
    });
  });

  app.post('/api/admin/clients', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const {
      labName,
      ownerName,
      email,
      phone,
      planName,
      monthlyPrice,
      dueDay,
      initialPassword,
      isActive,
      paidCurrentMonth,
    } = req.body || {};

    if (typeof labName !== 'string' || !labName.trim()) {
      res.status(400).json({ error: 'Informe o nome do laboratório/cliente.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Informe um e-mail válido para o cliente.' });
      return;
    }
    if (
      typeof initialPassword !== 'string' ||
      initialPassword.length < 6 ||
      initialPassword.length > 128
    ) {
      res.status(400).json({ error: 'A senha inicial deve ter entre 6 e 128 caracteres.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const db = readDb();
    if (
      db.clients.some((c) => c.email === normalizedEmail) ||
      (db.admin && db.admin.email === normalizedEmail)
    ) {
      res.status(409).json({ error: 'Já existe um cadastro com este e-mail.' });
      return;
    }

    const priceNum = Number(monthlyPrice);
    const safePrice =
      Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : db.planOffer.monthlyPrice;
    const dueNum = Number(dueDay);
    const safeDueDay =
      Number.isInteger(dueNum) && dueNum >= 1 && dueNum <= 31 ? dueNum : 10;

    const currentMonth = getCurrentMonthKey();
    const id = crypto.randomUUID();
    const monthlyPayments: Record<string, MonthlyPaymentRecord> = {};

    if (paidCurrentMonth) {
      monthlyPayments[currentMonth] = {
        month: currentMonth,
        amount: safePrice,
        paid: true,
        paidAt: getTodayDateKey(),
        notes: 'Pagamento inicial confirmado na liberação do acesso',
      };
    }

    const newClient: ClientAccount = {
      id,
      labName: labName.trim().slice(0, 120),
      ownerName: typeof ownerName === 'string' ? ownerName.trim().slice(0, 120) : '',
      email: normalizedEmail,
      phone: typeof phone === 'string' ? phone.trim().slice(0, 40) : '',
      planName:
        typeof planName === 'string' && planName.trim()
          ? planName.trim().slice(0, 60)
          : db.planOffer.planName,
      monthlyPrice: safePrice,
      dueDay: safeDueDay,
      isActive: isActive !== false,
      passwordHash: hashPassword(initialPassword),
      mustChangePassword: true,
      createdAt: new Date().toISOString(),
      monthlyPayments,
    };

    db.clients.unshift(newClient);
    db.workspaces[id] = createEmptyWorkspace(newClient.labName);
    writeDb(db);

    res.status(201).json({ client: sanitizeClient(newClient, currentMonth) });
  });

  app.patch('/api/admin/clients/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const clientId = String(req.params.id || '');
    const db = readDb();
    const client = db.clients.find((c) => c.id === clientId);
    if (!client) {
      res.status(404).json({ error: 'Cliente não encontrado.' });
      return;
    }

    const {
      labName,
      ownerName,
      phone,
      planName,
      monthlyPrice,
      dueDay,
      isActive,
      newPassword,
    } = req.body || {};

    if (typeof labName === 'string' && labName.trim()) {
      client.labName = labName.trim().slice(0, 120);
    }
    if (typeof ownerName === 'string') {
      client.ownerName = ownerName.trim().slice(0, 120);
    }
    if (typeof phone === 'string') {
      client.phone = phone.trim().slice(0, 40);
    }
    if (typeof planName === 'string' && planName.trim()) {
      client.planName = planName.trim().slice(0, 60);
    }
    if (monthlyPrice !== undefined) {
      const p = Number(monthlyPrice);
      if (Number.isFinite(p) && p >= 0) {
        client.monthlyPrice = p;
      }
    }
    if (dueDay !== undefined) {
      const d = Number(dueDay);
      if (Number.isInteger(d) && d >= 1 && d <= 31) {
        client.dueDay = d;
      }
    }
    if (typeof isActive === 'boolean') {
      client.isActive = isActive;
    }
    if (typeof newPassword === 'string' && newPassword.length > 0) {
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'A nova senha deve ter entre 6 e 128 caracteres.' });
        return;
      }
      client.passwordHash = hashPassword(newPassword);
      client.mustChangePassword = true;
    }

    writeDb(db);
    res.json({ client: sanitizeClient(client) });
  });

  app.post(
    '/api/admin/clients/:id/payments',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const clientId = String(req.params.id || '');
      const { month, paid, amount, paidAt, notes } = req.body || {};
      const targetMonth = isValidMonthKey(month) ? month : getCurrentMonthKey();

      const db = readDb();
      const client = db.clients.find((c) => c.id === clientId);
      if (!client) {
        res.status(404).json({ error: 'Cliente não encontrado.' });
        return;
      }

      const amountNum = amount !== undefined ? Number(amount) : client.monthlyPrice;
      const safeAmount =
        Number.isFinite(amountNum) && amountNum >= 0 ? amountNum : client.monthlyPrice;

      if (paid) {
        client.monthlyPayments[targetMonth] = {
          month: targetMonth,
          amount: safeAmount,
          paid: true,
          paidAt: typeof paidAt === 'string' && paidAt ? paidAt : getTodayDateKey(),
          notes: typeof notes === 'string' ? notes.trim().slice(0, 200) : undefined,
        };
      } else {
        client.monthlyPayments[targetMonth] = {
          month: targetMonth,
          amount: safeAmount,
          paid: false,
          notes: typeof notes === 'string' ? notes.trim().slice(0, 200) : undefined,
        };
      }

      writeDb(db);
      res.json({ client: sanitizeClient(client) });
    }
  );

  app.delete('/api/admin/clients/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const clientId = String(req.params.id || '');
    const db = readDb();
    const idx = db.clients.findIndex((c) => c.id === clientId);
    if (idx < 0) {
      res.status(404).json({ error: 'Cliente não encontrado.' });
      return;
    }
    db.clients.splice(idx, 1);
    delete db.workspaces[clientId];
    writeDb(db);
    res.json({ ok: true });
  });

  app.get('/api/admin/reports/monthly', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const rawMonth = req.query.month;
    const month = isValidMonthKey(rawMonth) ? rawMonth : getCurrentMonthKey();
    const db = readDb();

    const totalClients = db.clients.length;
    let activeClients = 0;
    let paidCount = 0;
    let unpaidActiveCount = 0;
    let totalExpected = 0;
    let totalReceived = 0;
    let totalPending = 0;

    const rows = db.clients.map((c) => {
      const rec = c.monthlyPayments[month];
      const expectedAmount = rec ? rec.amount : c.monthlyPrice;
      const isPaid = Boolean(rec?.paid);

      if (c.isActive) {
        activeClients++;
        totalExpected += expectedAmount;
        if (isPaid) {
          paidCount++;
          totalReceived += expectedAmount;
        } else {
          unpaidActiveCount++;
          totalPending += expectedAmount;
        }
      } else if (isPaid) {
        paidCount++;
        totalExpected += expectedAmount;
        totalReceived += expectedAmount;
      }

      return {
        clientId: c.id,
        labName: c.labName,
        ownerName: c.ownerName,
        email: c.email,
        phone: c.phone,
        planName: c.planName,
        dueDay: c.dueDay,
        isActive: c.isActive,
        isDemo: Boolean(c.isDemo),
        month,
        amount: expectedAmount,
        paid: isPaid,
        paidAt: rec?.paidAt || null,
        notes: rec?.notes || '',
      };
    });

    res.json({
      month,
      summary: {
        totalClients,
        activeClients,
        paidCount,
        unpaidActiveCount,
        totalExpected,
        totalReceived,
        totalPending,
      },
      rows,
    });
  });

  // ============================================================================
  // ROTAS DO CLIENTE (Workspace protético isolado e protegido por assinatura)
  // ============================================================================

  app.get('/api/lab/workspace', requireActiveClient, (req: AuthenticatedRequest, res: Response) => {
    const client = req.clientAccount!;
    const db = readDb();
    const ws = db.workspaces[client.id] || createEmptyWorkspace(client.labName);
    res.json({ workspace: ws });
  });

  app.put('/api/lab/workspace', requireActiveClient, (req: AuthenticatedRequest, res: Response) => {
    const client = req.clientAccount!;
    const { orders, clinics, couriers, settings, sequence } = req.body || {};

    if (!Array.isArray(orders) || !Array.isArray(clinics) || !Array.isArray(couriers)) {
      res.status(400).json({ error: 'Formato inválido do workspace.' });
      return;
    }

    const db = readDb();
    const safeSettings = {
      labName:
        settings && typeof settings.labName === 'string' && settings.labName.trim()
          ? settings.labName.trim().slice(0, 120)
          : client.labName,
      clientTemplateIntro:
        settings && typeof settings.clientTemplateIntro === 'string'
          ? settings.clientTemplateIntro.slice(0, 600)
          : DEFAULT_TEMPLATE_INTRO,
    };

    db.workspaces[client.id] = {
      orders,
      clinics,
      couriers,
      settings: safeSettings,
      sequence: typeof sequence === 'number' && Number.isFinite(sequence) ? sequence : 100,
    };
    writeDb(db);

    res.json({ ok: true });
  });

  app.post('/api/lab/reset-demo-session', requireActiveClient, (req: AuthenticatedRequest, res: Response) => {
    const client = req.clientAccount!;
    if (!client.isDemo) {
      res.status(403).json({ error: 'Disponível somente para a conta Demo.' });
      return;
    }
    const db = readDb();
    db.workspaces[client.id] = createDemoWorkspaceData();
    writeDb(db);
    res.json({ ok: true });
  });

  // Backups diários automáticos (somente ADM Master)
  app.get('/api/admin/backups', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    ensureTodayBackupExists();
    try {
      const files = fs
        .readdirSync(BACKUPS_DIR)
        .filter((f) => /^franchi-\d{4}-\d{2}-\d{2}\.json$/.test(f))
        .sort()
        .reverse();

      const backups = files.map((fileName) => {
        const fullPath = path.join(BACKUPS_DIR, fileName);
        const stat = fs.statSync(fullPath);
        const date = fileName.replace('franchi-', '').replace('.json', '');
        return {
          date,
          fileName,
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
        };
      });
      res.json({ backups });
    } catch {
      res.json({ backups: [] });
    }
  });

  app.get('/api/admin/backups/:date/download', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const rawDate = String(req.params.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      res.status(400).json({ error: 'Data de backup inválida.' });
      return;
    }
    const fileName = `franchi-${rawDate}.json`;
    const fullPath = path.join(BACKUPS_DIR, fileName);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Backup não encontrado para esta data.' });
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(fs.readFileSync(fullPath, 'utf-8'));
  });

  // Garante o snapshot diário ao iniciar e a cada virada de hora
  readDb();
  ensureTodayBackupExists();
  const dailyTimer = setInterval(() => {
    ensureTodayBackupExists();
  }, 1000 * 60 * 60);
  dailyTimer.unref();

  const httpServer = http.createServer(app);

  // Vite / Static serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FRANCHI server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

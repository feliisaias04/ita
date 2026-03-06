import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import multer from "multer";
import path from "path";
import fs from "fs";
import * as db from "./storage";
import { sendApprovalEmail, sendRejectionEmail } from "./email";

declare module "express-session" {
  interface SessionData {
    userId: string;
  }
}

const PgSession = connectPgSimple(session);

const uploadDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword"];
    cb(null, allowed.includes(file.mimetype));
  },
});

function requireAuth(req: Request, res: Response, next: () => void) {
  if (!req.session?.userId) return res.status(401).json({ message: "Não autorizado" });
  next();
}

function requireRole(...roles: string[]) {
  return async (req: Request, res: Response, next: () => void) => {
    if (!req.session?.userId) return res.status(401).json({ message: "Não autorizado" });
    const user = await db.getUserById(req.session.userId);
    if (!user || !roles.includes(user.role)) return res.status(403).json({ message: "Acesso negado" });
    (req as unknown as { user: typeof user }).user = user;
    next();
  };
}

export async function registerRoutes(app: Express): Promise<Server> {
  await db.initAdminUser();

  app.use(
    session({
      store: new PgSession({ conString: process.env.DATABASE_URL, tableName: "sessions" }),
      secret: process.env.SESSION_SECRET || "csa2026-secret-key",
      resave: false,
      saveUninitialized: false,
      cookie: { maxAge: 7 * 24 * 60 * 60 * 1000, secure: false, httpOnly: true },
    })
  );

  // Serve uploaded files
  app.use("/uploads", (req, res, next) => {
    if (!req.session?.userId) return res.status(401).json({ message: "Não autorizado" });
    next();
  });
  app.use("/uploads", require("express").static(uploadDir));

  // ─── Auth ──────────────────────────────────────────────────────────────────
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { name, email, password, category, academic_degree, institution, affiliation_type, thematic_axis } = req.body;
      if (!name || !email || !password || !category || !academic_degree || !institution || !affiliation_type) {
        return res.status(400).json({ message: "Todos os campos são obrigatórios" });
      }
      if (password.length < 6) return res.status(400).json({ message: "Senha deve ter pelo menos 6 caracteres" });
      const existing = await db.getUserByEmail(email);
      if (existing) return res.status(409).json({ message: "Email já registado" });
      const user = await db.createUser({ name, email, password, category, academic_degree, institution, affiliation_type, thematic_axis });
      const { password_hash: _, ...safeUser } = user;
      res.json({ user: safeUser, message: "Registo enviado. Aguarde aprovação." });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erro ao registar" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) return res.status(400).json({ message: "Email e senha obrigatórios" });
      const user = await db.getUserByEmail(email);
      if (!user) return res.status(401).json({ message: "Credenciais inválidas" });
      const valid = await db.verifyPassword(password, user.password_hash);
      if (!valid) return res.status(401).json({ message: "Credenciais inválidas" });
      if (user.status === "pending") return res.status(403).json({ message: "Conta pendente de aprovação" });
      if (user.status === "rejected") return res.status(403).json({ message: "Conta rejeitada. Contacte o administrador" });
      req.session.userId = user.id;
      const { password_hash: _, ...safeUser } = user;
      res.json({ user: safeUser });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erro ao autenticar" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(() => res.json({ message: "Sessão terminada" }));
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session?.userId) return res.status(401).json({ message: "Não autenticado" });
    const user = await db.getUserById(req.session.userId);
    if (!user) return res.status(401).json({ message: "Não autenticado" });
    const { password_hash: _, ...safeUser } = user;
    res.json({ user: safeUser });
  });

  app.put("/api/auth/biometric", requireAuth, async (req, res) => {
    const { enabled } = req.body;
    await db.enableBiometric(req.session!.userId!, enabled);
    res.json({ message: "Atualizado" });
  });

  // ─── Users / Admin ─────────────────────────────────────────────────────────
  app.get("/api/users", requireRole("admin", "supervisor"), async (req, res) => {
    try {
      const { status, role } = req.query as { status?: string; role?: string };
      const users = await db.getAllUsers(status, role === "participant" ? "participant" : undefined);
      res.json(users);
    } catch (err) {
      res.status(500).json({ message: "Erro ao buscar utilizadores" });
    }
  });

  app.put("/api/users/:id/status", requireRole("admin"), async (req, res) => {
    try {
      const { status } = req.body;
      if (!["approved", "rejected", "pending"].includes(status)) {
        return res.status(400).json({ message: "Estado inválido" });
      }
      const user = await db.updateUserStatus(req.params.id, status);
      if (status === "approved") {
        await db.createNotification({
          user_id: req.params.id,
          title: "Conta Aprovada!",
          message: "O Instituto de Tecnologia Agro-Alimentar (ITA), integrado na Universidade Rainha Njinga a Mbande, felicita por fazer parte do congresso e desejamos sucesso e que seu perfil está aprovado.",
          type: "success",
        });
        sendApprovalEmail(user.email, user.name).catch(err =>
          console.error("[EMAIL] Failed to send approval email:", err)
        );
      } else if (status === "rejected") {
        await db.createNotification({
          user_id: req.params.id,
          title: "Conta Rejeitada",
          message: "A sua conta foi rejeitada. Contacte o administrador.",
          type: "error",
        });
        sendRejectionEmail(user.email, user.name).catch(err =>
          console.error("[EMAIL] Failed to send rejection email:", err)
        );
      }
      const { password_hash: _, ...safe } = user;
      res.json(safe);
    } catch (err) {
      res.status(500).json({ message: "Erro ao atualizar estado" });
    }
  });

  app.put("/api/users/:id/role", requireRole("admin"), async (req, res) => {
    try {
      const { role } = req.body;
      if (!["participant", "supervisor", "admin"].includes(role)) {
        return res.status(400).json({ message: "Papel inválido" });
      }
      const user = await db.updateUserRole(req.params.id, role);
      const { password_hash: _, ...safe } = user;
      res.json(safe);
    } catch (err) {
      res.status(500).json({ message: "Erro ao atualizar papel" });
    }
  });

  // ─── Stats ─────────────────────────────────────────────────────────────────
  app.get("/api/stats", async (_req, res) => {
    try {
      const stats = await db.getParticipantStats();
      res.json(stats);
    } catch (err) {
      res.status(500).json({ message: "Erro ao buscar estatísticas" });
    }
  });

  // ─── Submissions ───────────────────────────────────────────────────────────
  app.get("/api/submissions", requireAuth, async (req, res) => {
    try {
      const user = await db.getUserById(req.session!.userId!);
      const isAdmin = user && ["admin", "supervisor"].includes(user.role);
      const submissions = await db.getSubmissions(isAdmin ? undefined : req.session!.userId!);
      res.json(submissions);
    } catch (err) {
      res.status(500).json({ message: "Erro ao buscar submissões" });
    }
  });

  app.post("/api/submissions", requireAuth, async (req, res) => {
    try {
      const user = await db.getUserById(req.session!.userId!);
      if (!user || user.status !== "approved") {
        return res.status(403).json({ message: "Conta não aprovada" });
      }
      const { title, abstract, keywords, thematic_axis } = req.body;
      if (!title || !abstract || !keywords || !thematic_axis) {
        return res.status(400).json({ message: "Todos os campos são obrigatórios" });
      }
      const submission = await db.createSubmission({
        user_id: req.session!.userId!, title, abstract, keywords, thematic_axis,
      });
      res.json(submission);
    } catch (err) {
      res.status(500).json({ message: "Erro ao criar submissão" });
    }
  });

  app.put("/api/submissions/:id", requireAuth, async (req, res) => {
    try {
      const { title, abstract, keywords, thematic_axis, status, admin_notes } = req.body;
      const user = await db.getUserById(req.session!.userId!);
      const isAdmin = user && ["admin", "supervisor"].includes(user.role);
      const updateData: Record<string, unknown> = {};
      if (title) updateData.title = title;
      if (abstract) updateData.abstract = abstract;
      if (keywords) updateData.keywords = keywords;
      if (thematic_axis) updateData.thematic_axis = thematic_axis;
      if (isAdmin && status) updateData.status = status;
      if (isAdmin && admin_notes !== undefined) updateData.admin_notes = admin_notes;
      const submission = await db.updateSubmission(req.params.id, updateData);
      if (isAdmin && status) {
        const full = await db.getSubmissionById(req.params.id);
        if (full) {
          await db.createNotification({
            user_id: full.user_id,
            title: status === "approved" ? "Submissão Aprovada!" : "Submissão Rejeitada",
            message: status === "approved"
              ? "A sua submissão foi aprovada pelo administrador."
              : `A sua submissão foi rejeitada. ${admin_notes || ""}`,
            type: status === "approved" ? "success" : "error",
          });
        }
      }
      res.json(submission);
    } catch (err) {
      res.status(500).json({ message: "Erro ao atualizar submissão" });
    }
  });

  app.post("/api/submissions/:id/upload", requireAuth, upload.single("file"), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ message: "Ficheiro obrigatório" });
      const fileUrl = `/uploads/${req.file.filename}`;
      const submission = await db.updateSubmission(req.params.id, {
        file_url: fileUrl,
        file_name: req.file.originalname,
        file_type: req.file.mimetype,
      });
      res.json(submission);
    } catch (err) {
      res.status(500).json({ message: "Erro ao carregar ficheiro" });
    }
  });

  // ─── Programs ──────────────────────────────────────────────────────────────
  app.get("/api/programs", async (_req, res) => {
    try {
      const programs = await db.getPrograms();
      res.json(programs);
    } catch (err) {
      res.status(500).json({ message: "Erro ao buscar programas" });
    }
  });

  app.post("/api/programs", requireRole("admin"), async (req, res) => {
    try {
      const { title, description, program_date } = req.body;
      if (!title || !program_date) return res.status(400).json({ message: "Título e data obrigatórios" });
      const program = await db.createProgram({ title, description, program_date });
      res.json(program);
    } catch (err) {
      res.status(500).json({ message: "Erro ao criar programa" });
    }
  });

  app.put("/api/programs/:id", requireRole("admin"), async (req, res) => {
    try {
      const { title, description, status } = req.body;
      const data: Record<string, unknown> = {};
      if (title) data.title = title;
      if (description !== undefined) data.description = description;
      if (status) data.status = status;
      const program = await db.updateProgram(req.params.id, data);
      res.json(program);
    } catch (err) {
      res.status(500).json({ message: "Erro ao atualizar programa" });
    }
  });

  app.delete("/api/programs/:id", requireRole("admin"), async (req, res) => {
    try {
      await db.deleteProgram(req.params.id);
      res.json({ message: "Programa eliminado" });
    } catch (err) {
      res.status(500).json({ message: "Erro ao eliminar programa" });
    }
  });

  app.post("/api/programs/:id/items", requireRole("admin"), async (req, res) => {
    try {
      const { title, speaker, item_time, item_order } = req.body;
      if (!title || !item_time) return res.status(400).json({ message: "Título e hora obrigatórios" });
      const item = await db.createProgramItem({
        program_id: req.params.id, title, speaker, item_time, item_order,
      });
      res.json(item);
    } catch (err) {
      res.status(500).json({ message: "Erro ao criar item" });
    }
  });

  app.put("/api/programs/:programId/items/:itemId", requireRole("admin"), async (req, res) => {
    try {
      const { title, speaker, item_time, completed, item_order } = req.body;
      const data: Record<string, unknown> = {};
      if (title !== undefined) data.title = title;
      if (speaker !== undefined) data.speaker = speaker;
      if (item_time !== undefined) data.item_time = item_time;
      if (completed !== undefined) data.completed = completed;
      if (item_order !== undefined) data.item_order = item_order;
      const item = await db.updateProgramItem(req.params.itemId, data);
      res.json(item);
    } catch (err) {
      res.status(500).json({ message: "Erro ao atualizar item" });
    }
  });

  app.delete("/api/programs/:programId/items/:itemId", requireRole("admin"), async (req, res) => {
    try {
      await db.deleteProgramItem(req.params.itemId);
      res.json({ message: "Item eliminado" });
    } catch (err) {
      res.status(500).json({ message: "Erro ao eliminar item" });
    }
  });

  // ─── Check-ins ─────────────────────────────────────────────────────────────
  app.post("/api/checkins", requireRole("admin", "supervisor"), async (req, res) => {
    try {
      const { user_id } = req.body;
      if (!user_id) return res.status(400).json({ message: "ID do utilizador obrigatório" });
      const result = await db.createCheckIn(user_id, req.session!.userId!);
      if (result.already) {
        return res.status(409).json({ message: "Presença já marcada", checkIn: result.checkIn });
      }
      await db.createNotification({
        user_id,
        title: "Presença Confirmada!",
        message: "A sua presença no congresso foi marcada com sucesso.",
        type: "success",
      });
      res.json(result.checkIn);
    } catch (err) {
      res.status(500).json({ message: "Erro ao marcar presença" });
    }
  });

  app.get("/api/checkins", requireRole("admin", "supervisor"), async (_req, res) => {
    try {
      const checkIns = await db.getCheckIns();
      res.json(checkIns);
    } catch (err) {
      res.status(500).json({ message: "Erro ao buscar check-ins" });
    }
  });

  app.get("/api/checkins/me", requireAuth, async (req, res) => {
    try {
      const checkIn = await db.getUserCheckIn(req.session!.userId!);
      res.json(checkIn || null);
    } catch (err) {
      res.status(500).json({ message: "Erro" });
    }
  });

  // ─── Notifications ─────────────────────────────────────────────────────────
  app.get("/api/notifications", requireAuth, async (req, res) => {
    try {
      const notifications = await db.getUserNotifications(req.session!.userId!);
      res.json(notifications);
    } catch (err) {
      res.status(500).json({ message: "Erro ao buscar notificações" });
    }
  });

  app.put("/api/notifications/:id/read", requireAuth, async (req, res) => {
    try {
      await db.markNotificationRead(req.params.id);
      res.json({ message: "Marcado como lido" });
    } catch (err) {
      res.status(500).json({ message: "Erro" });
    }
  });

  app.put("/api/notifications/read-all", requireAuth, async (req, res) => {
    try {
      await db.markAllNotificationsRead(req.session!.userId!);
      res.json({ message: "Todas marcadas como lidas" });
    } catch (err) {
      res.status(500).json({ message: "Erro" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

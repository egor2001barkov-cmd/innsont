import { connect as netConnect, type Socket } from "node:net";
import { connect as tlsConnect } from "node:tls";

/**
 * Отправка почты по SMTP без сторонних зависимостей (M7, аудит 26.11.2026).
 *
 * Настройки в окружении сервера:
 *   SMTP_HOST, SMTP_PORT (465 — сразу TLS, иначе STARTTLS), SMTP_FROM (адрес отправителя),
 *   SMTP_USER, SMTP_PASS — если сервер требует авторизацию.
 *
 * Если почта не настроена, sendMail возвращает { ok: false, reason: "not_configured" },
 * и вызывающий код честно говорит об этом пользователю вместо «письмо отправлено».
 * Секреты в логи не пишутся: в ошибке остаётся только SMTP-код ответа сервера.
 */

export type MailInput = { to: string; subject: string; text: string };

export type MailResult =
  | { ok: true }
  | { ok: false; reason: "not_configured" | "send_failed"; detail?: string };

const SOCKET_TIMEOUT_MS = 15_000;

export function mailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
}

/** Адрес для запасного пути в текстах: куда писать, если письмо не отправилось. */
export function supportEmail() {
  return process.env.SUPPORT_EMAIL || "sales@insont.ru";
}

type SmtpResponse = { code: number; lines: string[] };

/** Ждёт многострочный ответ вида "250-…\n250 …". */
function readResponse(socket: Socket): Promise<SmtpResponse> {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      // последняя строка ответа отделяется пробелом, а не дефисом
      const m = buffer.match(/(?:^|\n)(\d{3})[ ]([^\n]*)\r?\n$/);
      if (m) {
        cleanup();
        resolve({ code: Number(m[1]), lines: buffer.split(/\r?\n/).filter(Boolean) });
      }
    };
    const onError = () => {
      cleanup();
      reject(new Error("smtp_socket"));
    };
    const onClose = () => {
      cleanup();
      reject(new Error("smtp_closed"));
    };
    const onTimeout = () => {
      cleanup();
      socket.destroy();
      reject(new Error("smtp_timeout"));
    };
    function cleanup() {
      socket.off("data", onData);
      socket.off("error", onError);
      socket.off("close", onClose);
      socket.off("timeout", onTimeout);
    }
    socket.on("data", onData);
    socket.on("error", onError);
    socket.on("close", onClose);
    socket.setTimeout(SOCKET_TIMEOUT_MS, onTimeout);
  });
}

function command(socket: Socket, line: string) {
  socket.write(line + "\r\n", "utf8");
  return readResponse(socket);
}

function encodeHeader(value: string) {
  return `=?utf-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

/** Тело письма: base64 строками по 76 символов, чтобы кириллица дошла в любом клиенте. */
function buildMessage(input: MailInput, from: string) {
  const boundaryLines = Buffer.from(input.text, "utf8").toString("base64").match(/.{1,76}/g) || [];
  return [
    `From: INSONT <${from}>`,
    `To: <${input.to}>`,
    `Subject: ${encodeHeader(input.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    ...boundaryLines,
    "",
  ].join("\r\n");
}

function openSocket(host: string, port: number, secure: boolean): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = secure
      ? tlsConnect({ host, port, servername: host })
      : netConnect({ host, port });
    socket.once("error", reject);
    socket.once("connect", () => resolve(socket));
    socket.once("timeout", () => {
      socket.destroy();
      reject(new Error("smtp_timeout"));
    });
    socket.setTimeout(SOCKET_TIMEOUT_MS);
  });
}

export async function sendMail(input: MailInput): Promise<MailResult> {
  const host = process.env.SMTP_HOST;
  const from = process.env.SMTP_FROM;
  if (!host || !from) return { ok: false, reason: "not_configured" };
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASS || "";

  let socket: Socket | null = null;
  try {
    socket = await openSocket(host, port, port === 465);
    await readResponse(socket); // приветствие сервера

    const ehlo = await command(socket, `EHLO ${process.env.SMTP_HELO || "insont.ru"}`);
    if (ehlo.code >= 400) throw new Error(`smtp_${ehlo.code}`);

    const starttls = ehlo.lines.some((l) => /STARTTLS/i.test(l));
    if (starttls && port !== 465) {
      const upgrade = await command(socket, "STARTTLS");
      if (upgrade.code >= 400) throw new Error(`smtp_${upgrade.code}`);
      const plain = socket;
      const secure = tlsConnect({ socket: plain, servername: host });
      socket = secure;
      await new Promise<void>((resolve, reject) => {
        secure.once("secureConnect", () => resolve());
        secure.once("error", reject);
        secure.setTimeout(SOCKET_TIMEOUT_MS, () => {
          secure.destroy();
          reject(new Error("smtp_timeout"));
        });
      });
      const again = await command(socket, `EHLO ${process.env.SMTP_HELO || "insont.ru"}`);
      if (again.code >= 400) throw new Error(`smtp_${again.code}`);
    }

    if (user && pass) {
      const auth = await command(socket, "AUTH LOGIN");
      if (auth.code >= 400) throw new Error(`smtp_${auth.code}`);
      const userOk = await command(socket, Buffer.from(user, "utf8").toString("base64"));
      if (userOk.code >= 400) throw new Error(`smtp_${userOk.code}`);
      const passOk = await command(socket, Buffer.from(pass, "utf8").toString("base64"));
      if (passOk.code >= 400) throw new Error(`smtp_${passOk.code}`);
    }

    const mailFrom = await command(socket, `MAIL FROM:<${from}>`);
    if (mailFrom.code >= 400) throw new Error(`smtp_${mailFrom.code}`);
    const rcptTo = await command(socket, `RCPT TO:<${input.to}>`);
    if (rcptTo.code >= 400) throw new Error(`smtp_${rcptTo.code}`);
    const data = await command(socket, "DATA");
    if (data.code >= 400) throw new Error(`smtp_${data.code}`);

    // точки в начале строк тела удваиваются — иначе сервер примет их за конец письма
    const message = buildMessage(input, from).replace(/(^|\n)\./g, "$1..");
    socket.write(message + "\r\n.\r\n", "utf8");
    const accepted = await readResponse(socket);
    if (accepted.code >= 400) throw new Error(`smtp_${accepted.code}`);
    socket.end("QUIT\r\n");
    return { ok: true };
  } catch (e) {
    const detail = e instanceof Error ? e.message : "smtp_unknown";
    // код ответа или тип ошибки — без адресов, паролей и текста письма
    return { ok: false, reason: "send_failed", detail: /^smtp_[a-z0-9_]+$/i.test(detail) ? detail : "smtp_unknown" };
  } finally {
    socket?.destroy();
  }
}

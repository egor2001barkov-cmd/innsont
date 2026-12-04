"use client";

import { useEffect, useState } from "react";
import { HBars } from "@/components/kabinet/Charts";
import { LineChart } from "@/components/kabinet/WsChart";
import { RESEARCH_MODELS, type ModelId } from "@/lib/brand-research";
import { limitText, saveSession, usageOfSession, type Session } from "@/lib/session";
import { useWorkspace } from "@/components/kabinet/useWorkspace";

type Summary = { id: string; brand: string; niche: string; city: string; questions: number; answers: number; updatedAt: string };

type Answer = { questionId: string; model: ModelId; mentioned: boolean; brands: string[]; quote: string; text: string; source: "auto" | "manual"; at: string };

type Item = {
  id: string;
  brand: string;
  brandVariants: string[];
  niche: string;
  city: string;
  competitors: string[];
  questions: { id: string; text: string }[];
  answers: Answer[];
  updatedAt: string;
  summary: {
    models: ModelId[];
    cells: { question: { id: string; text: string }; answers: Record<string, Answer | null> }[];
    shares: { model: ModelId; total: number; mentioned: number; share: number | null }[];
    dynamics: { model: ModelId; points: { date: string; share: number | null }[] }[];
    rivals: [string, number][];
  };
};

type Payload = {
  item?: Item;
  error?: string;
  answered?: number;
  failed?: number;
  refunded?: number;
  questionsSource?: string;
  provider?: string;
  profile?: Partial<Session>;
  /** модели, к которым у сервера есть ключ: по ним интерфейс показывает кнопки автоматического замера */
  autoModels?: ModelId[];
};

const modelName = (id: ModelId) => RESEARCH_MODELS.find((m) => m.id === id)?.name || id;
const EMPTY_FORM = { brand: "", variants: "", niche: "", city: "", competitors: "" };
const splitList = (value: string) =>
  value
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean);

async function call(method: string, url: string, body?: unknown): Promise<Payload> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Payload;
    if (!res.ok) return { error: data.error || `Ошибка ${res.status}` };
    return data;
  } catch {
    return { error: "Сеть недоступна, попробуйте ещё раз" };
  }
}

export default function ResearchPage() {
  const { session, setSession, ready } = useWorkspace();
  const [list, setList] = useState<Summary[] | null>(null);
  const [item, setItem] = useState<Item | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [questionsText, setQuestionsText] = useState("");
  const [cell, setCell] = useState<{ questionId: string; model: ModelId } | null>(null);
  const [pasted, setPasted] = useState("");
  const [draft, setDraft] = useState(EMPTY_FORM);
  /** null — ещё не узнали у сервера, какие модели он опрашивает сам */
  const [serverModels, setServerModels] = useState<ModelId[] | null>(null);

  function loadList() {
    void fetch("/api/kabinet/research", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { items?: Summary[]; autoModels?: ModelId[] }) => {
        setList(d.items || []);
        if (Array.isArray(d.autoModels)) setServerModels(d.autoModels);
      })
      .catch(() => setList([]));
  }

  useEffect(loadList, []);

  /** Ответ с профилем означает, что списались генерации: сверяем сессию с сервером. */
  function apply(res: Payload) {
    if (res.profile && session) {
      const next = { ...session, ...res.profile } as Session;
      saveSession(next);
      setSession(next);
    }
    if (res.item) setItem(res.item);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy("create");
    setErr("");
    setNote("");
    const res = await call("POST", "/api/kabinet/research", {
      brand: draft.brand,
      niche: draft.niche,
      city: draft.city,
      variants: splitList(draft.variants),
      competitors: splitList(draft.competitors),
    });
    setBusy("");
    if (res.error || !res.item) return setErr(res.error || "Не удалось создать исследование");
    if (res.autoModels) setServerModels(res.autoModels);
    setItem(res.item);
    setQuestionsText(res.item.questions.map((q) => q.text).join("\n"));
    setNote(
      res.questionsSource === "template"
        ? "Начали с типовых вопросов по сфере. Их можно поправить или попросить модель составить свои."
        : "Исследование создано.",
    );
    setDraft(EMPTY_FORM);
    loadList();
  }

  async function open(id: string) {
    setErr("");
    setNote("");
    const res = await call("GET", `/api/kabinet/research/${id}`);
    if (res.error || !res.item) return setErr(res.error || "Не удалось открыть исследование");
    setItem(res.item);
    setQuestionsText(res.item.questions.map((q) => q.text).join("\n"));
    setCell(null);
  }

  async function saveQuestions() {
    if (!item || busy) return;
    setBusy("questions");
    setErr("");
    setNote("");
    const texts = questionsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await call("PUT", `/api/kabinet/research/${item.id}/questions`, { questions: texts });
    setBusy("");
    if (res.error || !res.item) return setErr(res.error || "Не удалось сохранить вопросы");
    apply(res);
    setQuestionsText(res.item.questions.map((q) => q.text).join("\n"));
    setNote("Вопросы сохранены. Ответы на удалённые вопросы убраны из таблицы.");
  }

  async function generateQuestions() {
    if (!item || busy) return;
    setBusy("generate");
    setErr("");
    setNote("");
    const res = await call("POST", `/api/kabinet/research/${item.id}/questions`, {});
    setBusy("");
    if (res.error || !res.item) return setErr(session && !res.error ? limitText(session, "prompt") : res.error || "Модель не составила вопросы");
    apply(res);
    setQuestionsText(res.item.questions.map((q) => q.text).join("\n"));
    setNote(
      res.provider === "template"
        ? "Модель не смогла составить вопросы, оставили типовые. Генерация не списана."
        : "Модель составила вопросы. Проверьте, что в них нет названия вашего бренда.",
    );
  }

  async function run(model: ModelId) {
    if (!item || busy) return;
    setBusy(`run-${model}`);
    setErr("");
    setNote("");
    const res = await call("POST", `/api/kabinet/research/${item.id}/run`, { model });
    setBusy("");
    if (res.error || !res.item) return setErr(res.error || "Замер не удался");
    apply(res);
    setNote(
      `${modelName(model)} ответил на ${res.answered} из ${res.item.questions.length} вопросов` +
        (res.failed ? `, не ответил на ${res.failed} (генерации за них возвращены)` : "") +
        ". Модель отвечала без доступа к поиску: это её представление о рынке.",
    );
  }

  async function savePasted() {
    if (!item || !cell || busy) return;
    setBusy("paste");
    setErr("");
    setNote("");
    const res = await call("PUT", `/api/kabinet/research/${item.id}/answer`, {
      questionId: cell.questionId,
      model: cell.model,
      text: pasted,
    });
    setBusy("");
    if (res.error || !res.item) return setErr(res.error || "Не удалось сохранить ответ");
    apply(res);
    setPasted("");
    setNote("Ответ сохранён. Отметка «назвал / не назвал» поставлена тем же правилом, что и в автоматическом замере.");
  }

  async function remove() {
    if (!item || busy) return;
    if (!window.confirm(`Удалить исследование «${item.brand}» вместе со всеми ответами?`)) return;
    setBusy("delete");
    const res = await call("DELETE", `/api/kabinet/research/${item.id}`);
    setBusy("");
    if (res.error) return setErr(res.error);
    setItem(null);
    loadList();
  }

  if (!ready) return null;
  // кнопки автоматического замера — по моделям сервера, а не по моделям, у которых уже есть ответы:
  // иначе у нового исследования кнопок не было вовсе
  const autoModels = serverModels || [];
  const usage = usageOfSession(session);
  const left = usage.prompts.limit - usage.prompts.used;

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-sm text-[#6b7280]">
        Показываем, в скольких ответах моделей вас называют. Каждый процент раскладывается до вопроса и ответа.
        Автоматически замеряют модели, к которым у кабинета есть доступ (DeepSeek, YandexGPT): они отвечают без поиска.
        Ответы GigaChat, ChatGPT и Алисы вставьте вручную: скопируйте ответ из приложения и вставьте его в клетку таблицы.
      </p>

      {err && <p className="mt-4 rounded-lg bg-[#fff7f7] px-4 py-3 text-sm text-[#b91c1c]">{err}</p>}
      {note && <p className="mt-4 rounded-lg bg-[#f0fdf4] px-4 py-3 text-sm text-[#166534]">{note}</p>}

      {!item && (
        <>
          <form className="ws-card mt-5 grid gap-3 p-5 md:grid-cols-2" onSubmit={(e) => void create(e)}>
            <div className="md:col-span-2">
              <h1 className="text-xl font-semibold">Новое исследование</h1>
            </div>
            <input
              className="ws-input"
              required
              placeholder="Бренд: как вас называют клиенты"
              value={draft.brand}
              onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
              maxLength={80}
            />
            <input
              className="ws-input"
              placeholder="Другие написания бренда через запятую: латиница, сокращение"
              value={draft.variants}
              onChange={(e) => setDraft({ ...draft, variants: e.target.value })}
              maxLength={200}
            />
            <input
              className="ws-input"
              required
              placeholder="Сфера: например, установка пластиковых окон"
              value={draft.niche}
              onChange={(e) => setDraft({ ...draft, niche: e.target.value })}
              maxLength={120}
            />
            <input
              className="ws-input"
              placeholder="Город (можно оставить пустым)"
              value={draft.city}
              onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              maxLength={60}
            />
            <input
              className="ws-input md:col-span-2"
              placeholder="Конкуренты через запятую: их названия тоже отмечаются в ответах"
              value={draft.competitors}
              onChange={(e) => setDraft({ ...draft, competitors: e.target.value })}
              maxLength={400}
            />
            <div className="md:col-span-2">
              <button className="ws-btn ws-btn-primary" type="submit" disabled={Boolean(busy)}>
                {busy === "create" ? "Создаём…" : "Создать исследование"}
              </button>
            </div>
          </form>

          <h2 className="mt-8 text-lg font-semibold">Мои исследования</h2>
          <div className="ws-card mt-3 min-w-0 overflow-x-auto">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Бренд</th>
                  <th>Сфера</th>
                  <th>Город</th>
                  <th>Вопросов</th>
                  <th>Ответов</th>
                  <th>Обновлено</th>
                </tr>
              </thead>
              <tbody>
                {list === null && (
                  <tr>
                    <td colSpan={6} className="text-[#6b7280]">
                      Загружаем…
                    </td>
                  </tr>
                )}
                {list !== null && list.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-[#6b7280]">
                      Исследований пока нет. Создайте первое: это бесплатно, платными бывают только запросы к моделям.
                    </td>
                  </tr>
                )}
                {list?.map((r) => (
                  <tr key={r.id} className="cursor-pointer" onClick={() => void open(r.id)}>
                    <td className="font-medium">{r.brand}</td>
                    <td>{r.niche}</td>
                    <td>{r.city || "—"}</td>
                    <td>{r.questions}</td>
                    <td>{r.answers}</td>
                    <td>{r.updatedAt.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {item && (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">{item.brand}</h1>
              <p className="text-sm text-[#6b7280]">
                {item.niche}
                {item.city ? ` · ${item.city}` : ""}
                {item.competitors.length ? ` · конкуренты: ${item.competitors.join(", ")}` : ""}
              </p>
            </div>
            <div className="flex gap-2">
              <button className="ws-btn ws-btn-outline" type="button" onClick={() => setItem(null)}>
                К списку
              </button>
              <button className="ws-btn ws-btn-outline text-[#b91c1c]" type="button" onClick={() => void remove()} disabled={Boolean(busy)}>
                Удалить
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {item.summary.shares.map((s) => (
              <div key={s.model} className="ws-card p-4">
                <div className="text-[12px] font-medium text-[#6b7280]">{modelName(s.model)}</div>
                <div className="mt-1 text-[28px] font-bold tracking-tight">{s.share === null ? "—" : `${s.share}%`}</div>
                <div className="text-[12px] text-[#9ca3af]">
                  назвала в {s.mentioned} из {s.total} ответов
                </div>
              </div>
            ))}
            {item.summary.shares.length === 0 && (
              <div className="ws-card p-4 text-sm text-[#6b7280] md:col-span-3">
                Замеров ещё не было. Запустите автоматический замер или вставьте ответы модели.
              </div>
            )}
          </div>

          <div className="ws-card mt-5 p-5">
            <h2 className="text-[15px] font-semibold">Вопросы</h2>
            <p className="mt-1 text-[13px] text-[#6b7280]">По одному в строке. Названия бренда в вопросах быть не должно: модель решает сама.</p>
            <textarea
              className="ws-input mt-3 min-h-[180px] font-mono text-[12.5px]"
              value={questionsText}
              onChange={(e) => setQuestionsText(e.target.value)}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button className="ws-btn ws-btn-primary" type="button" onClick={() => void saveQuestions()} disabled={Boolean(busy)}>
                {busy === "questions" ? "Сохраняем…" : "Сохранить вопросы"}
              </button>
              <button className="ws-btn ws-btn-outline" type="button" onClick={() => void generateQuestions()} disabled={Boolean(busy)}>
                {busy === "generate" ? "Модель составляет…" : "Составить вопросы с помощью модели (1 генерация)"}
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#f3f4f6] pt-4">
              {serverModels !== null && autoModels.length === 0 && (
                <span className="text-[13px] text-[#6b7280]">Автоматический замер недоступен: на сервере нет ключей моделей. Ответы можно вставить вручную.</span>
              )}
              {autoModels.map((m) => (
                <button key={m} className="ws-btn ws-btn-primary" type="button" onClick={() => void run(m)} disabled={Boolean(busy)}>
                  {busy === `run-${m}` ? "Модель отвечает…" : `Замерить автоматически: ${modelName(m)}`}
                </button>
              ))}
              <span className="text-[13px] text-[#6b7280]">
                Замер {item.questions.length} вопросов стоит {Math.max(1, Math.ceil(item.questions.length / 10))} генерации · осталось {left} в этом
                месяце
              </span>
            </div>
          </div>

          <div className="ws-card mt-5 min-w-0 overflow-x-auto">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Вопрос</th>
                  {item.summary.models.map((m) => (
                    <th key={m}>{modelName(m)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {item.summary.cells.map((row) => (
                  <tr key={row.question.id}>
                    <td className="max-w-[360px]">{row.question.text}</td>
                    {item.summary.models.map((m) => {
                      const a = row.answers[m];
                      const others = a ? a.brands.filter((b) => b.toLowerCase() !== item.brand.toLowerCase()).slice(0, 2) : [];
                      return (
                        <td key={m}>
                          <button
                            type="button"
                            className={`rounded-md px-2 py-1 text-left text-[12.5px] ${
                              a ? (a.mentioned ? "bg-[#dcfce7] text-[#166534]" : "bg-[#f3f4f6] text-[#4b5563]") : "text-[#9ca3af]"
                            }`}
                            title={a ? a.quote : "Ответа нет: вставьте ответ модели"}
                            onClick={() => {
                              setCell({ questionId: row.question.id, model: m });
                              setPasted(a?.text || "");
                            }}
                          >
                            {a ? (a.mentioned ? "назвал" : "не назвал") : "вставить"}
                            {others.length ? ` · ${others.join(", ")}` : ""}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[13px] text-[#6b7280]">Нажмите на клетку, чтобы прочитать ответ целиком или заменить его.</p>

          {cell && (
            <div className="ws-card mt-5 p-5">
              <h2 className="text-[15px] font-semibold">
                Ответ: {modelName(cell.model)} · {item.questions.find((q) => q.id === cell.questionId)?.text}
              </h2>
              <textarea
                className="ws-input mt-3 min-h-[140px] text-[13px]"
                placeholder="Вставьте сюда ответ модели из приложения GigaChat, ChatGPT, Алисы или Нейро"
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
              />
              <div className="mt-3 flex gap-2">
                <button className="ws-btn ws-btn-primary" type="button" onClick={() => void savePasted()} disabled={Boolean(busy)}>
                  {busy === "paste" ? "Сохраняем…" : "Сохранить ответ"}
                </button>
                <button className="ws-btn ws-btn-outline" type="button" onClick={() => setCell(null)}>
                  Закрыть
                </button>
              </div>
            </div>
          )}

          {item.summary.dynamics.some((d) => d.points.some((p) => p.share !== null)) && (
            <div className="ws-card mt-5 p-5">
              <h2 className="text-[15px] font-semibold">Динамика по датам замера</h2>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {item.summary.dynamics
                  .filter((d) => d.points.some((p) => p.share !== null))
                  .map((d) => (
                    <div key={d.model}>
                      <p className="text-[13px] font-medium">{modelName(d.model)}</p>
                      <LineChart points={d.points.map((p) => ({ label: p.date.slice(5), value: p.share ?? 0 }))} color="#0f766e" />
                    </div>
                  ))}
              </div>
            </div>
          )}

          {item.summary.rivals.length > 0 && (
            <div className="ws-card mt-5 p-5">
              <h2 className="text-[15px] font-semibold">Кого ещё называют в ответах</h2>
              <HBars items={item.summary.rivals.map(([label, value]) => ({ label, value, color: "#6b7280" }))} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

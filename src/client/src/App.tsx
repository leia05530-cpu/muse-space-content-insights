import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Transcript = State["transcripts"][number];
type Scene = Transcript["scenes"][number];
type Member = State["members"][number];
type Persona = State["personas"][number];

const TABS = [
  { id: "transcript", label: "文字稿笔记", icon: "🎬" },
  { id: "family", label: "家族树", icon: "🌳" },
  { id: "dlog", label: "离散对数", icon: "🔢" },
  { id: "forum", label: "分身论坛", icon: "💬" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const STYLES = ["考据派", "杠精", "和事佬", "段子手", "数据派", "文艺派"] as const;
const COLORS = ["#1e3a5f", "#c0392b", "#2e7d5b", "#6d4c9f", "#b7791f", "#0e7c86"];

const btn =
  "inline-flex items-center justify-center gap-1 rounded-full px-4 py-2 text-sm font-medium transition active:scale-[0.98] disabled:opacity-50";
const btnPrimary = `${btn} bg-[var(--accent)] text-[var(--on-accent)]`;
const btnGhost = `${btn} border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]`;
const btnDanger = `${btn} border border-[var(--border)] bg-[var(--surface)] text-[var(--red)]`;
const inputCls =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]";
const labelCls = "mb-1 block text-sm font-medium text-[var(--dim)]";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      {children}
    </label>
  );
}

function Empty({ title, hint, action }: { title: string; hint: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-10 text-center">
      <p className="font-serif-sc text-lg text-[var(--text)]">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--dim)]">{hint}</p>
      {action ? <div className="mt-4 flex justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabId>("transcript");
  const [notice, setNotice] = useState("");
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const onError = (e: unknown) =>
    setNotice(e instanceof Error ? e.message : "操作失败，请重试");

  const loadSample = useMutation({
    mutationFn: () => api.loadSample({}),
    onSuccess: () => { setNotice("示例已载入，四个模块都能看到样子了。"); invalidate(); },
    onError,
  });
  const clearSample = useMutation({
    mutationFn: () => api.clearSample({}),
    onSuccess: () => { setNotice("示例已清空，你自己录入的内容都保留着。"); invalidate(); },
    onError,
  });

  const data = state.data;
  const hasSample = !!data && (
    data.transcripts.some((t) => t.isSample) ||
    data.members.some((m) => m.isSample) ||
    data.personas.some((p) => p.isSample) ||
    data.threads.some((t) => t.isSample)
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-3xl px-4 pb-28">
        <header className="pt-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-serif-sc text-2xl font-bold leading-tight">内容理解合集</h1>
              <p className="mt-1 text-sm text-[var(--dim)]">
                {data?.profile.nickname
                  ? `${data.profile.nickname}${data.profile.focus ? ` · 关注：${data.profile.focus}` : ""}`
                  : "看懂内容，也看懂关系与结构"}
              </p>
            </div>
            <div className="flex gap-2">
              {!hasSample && (
                <button type="button" className={btnGhost} disabled={loadSample.isPending}
                  onClick={() => loadSample.mutate()}>
                  载入示例
                </button>
              )}
              {hasSample && (
                <button type="button" className={btnDanger} disabled={clearSample.isPending}
                  onClick={() => clearSample.mutate()}>
                  清空示例
                </button>
              )}
            </div>
          </div>

          <nav aria-label="模块切换" className="mt-4 grid grid-cols-4 gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5">
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-pressed={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-1 py-2.5 text-center transition active:scale-[0.98] ${
                  tab === t.id
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "text-[var(--dim)]"
                }`}>
                <span className="block text-lg leading-none" aria-hidden>{t.icon}</span>
                <span className="mt-1 block text-xs font-medium sm:text-sm">{t.label}</span>
              </button>
            ))}
          </nav>
        </header>

        {notice && (
          <p role="status" className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm">
            {notice}
            <button type="button" aria-label="关闭提示" className="float-right px-2 text-[var(--dim)]"
              onClick={() => setNotice("")}>✕</button>
          </p>
        )}

        {state.isPending && <p className="py-16 text-center text-[var(--dim)]">正在打开合集…</p>}
        {state.error && (
          <div className="py-16 text-center">
            <p className="text-[var(--red)]">加载失败</p>
            <button type="button" className={`${btnGhost} mt-3`} onClick={() => state.refetch()}>重试</button>
          </div>
        )}

        {data && !data.profile.onboarded && (
          <Onboarding
            busy={loadSample.isPending}
            onDone={(msg) => { setNotice(msg); invalidate(); }}
            onSample={() => loadSample.mutate()}
            onError={onError}
          />
        )}

        {data && (
          <section className="mt-5">
            {tab === "transcript" && (
              <TranscriptTab data={data} invalidate={invalidate} onError={onError} setNotice={setNotice} />
            )}
            {tab === "family" && (
              <FamilyTab data={data} invalidate={invalidate} onError={onError} setNotice={setNotice} />
            )}
            {tab === "dlog" && (
              <DlogTab data={data} invalidate={invalidate} onError={onError} setNotice={setNotice} />
            )}
            {tab === "forum" && (
              <ForumTab data={data} invalidate={invalidate} onError={onError} setNotice={setNotice} />
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function Onboarding({
  busy, onDone, onSample, onError,
}: {
  busy: boolean;
  onDone: (msg: string) => void;
  onSample: () => void;
  onError: (e: unknown) => void;
}) {
  const [nickname, setNickname] = useState("");
  const [focus, setFocus] = useState("");
  const save = useMutation({
    mutationFn: () => api.saveProfile({ nickname: nickname.trim(), focus: focus.trim() }),
    onSuccess: () => onDone("已保存。四个模块都在上方，挑一个开始吧。"),
    onError,
  });
  return (
    <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="font-serif-sc text-lg font-bold">先认识一下</h2>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
        这里有四个小工具：给视频文字稿分场景写感想与提问、画一棵家族树、探索离散对数索引表、围观几个分身在论坛互回。填个称呼就能开始，也可以先载入示例看看样子。
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="你的称呼（选填）">
          <input aria-label="你的称呼" className={inputCls} value={nickname} {...FIELDS.saveProfile.nickname}
            placeholder="例如：小满" onChange={(e) => setNickname(e.target.value)} />
        </Field>
        <Field label="最近关注什么（选填）">
          <input aria-label="最近关注什么" className={inputCls} value={focus} {...FIELDS.saveProfile.focus}
            placeholder="例如：纪录片、密码学、家族故事" onChange={(e) => setFocus(e.target.value)} />
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} disabled={save.isPending}
          onClick={() => save.mutate()}>
          {save.isPending ? "保存中…" : "开始使用"}
        </button>
        <button type="button" className={btnGhost} disabled={busy}
          onClick={() => { save.mutate(); onSample(); }}>
          载入示例看看
        </button>
      </div>
    </div>
  );
}

type TabProps = {
  data: State;
  invalidate: () => void;
  onError: (e: unknown) => void;
  setNotice: (s: string) => void;
};

// ================= 文字稿 =================
function TranscriptTab({ data, invalidate, onError, setNotice }: TabProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(data.transcripts.length === 0);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [raw, setRaw] = useState("");
  const [keyword, setKeyword] = useState("");
  const [starredOnly, setStarredOnly] = useState(false);

  const selected =
    data.transcripts.find((t) => t.id === selectedId) ?? data.transcripts[0] ?? null;

  const create = useMutation({
    mutationFn: () => api.createTranscript({ title: title.trim(), source: source.trim(), raw }),
    onSuccess: (r) => {
      setNotice(`已切成 ${r.sceneCount} 个场景，感想与提问都生成好了。`);
      setTitle(""); setSource(""); setRaw(""); setShowForm(false);
      setSelectedId(r.id);
      invalidate();
    },
    onError,
  });
  const reannotate = useMutation({
    mutationFn: (id: number) => api.reannotate({ transcriptId: id }),
    onSuccess: () => { setNotice("感想与提问已重新生成。"); invalidate(); },
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteTranscript({ id }),
    onSuccess: () => { setNotice("这篇文字稿已删除。"); setSelectedId(null); invalidate(); },
    onError,
  });

  const scenes = (selected?.scenes ?? []).filter((s) => {
    if (starredOnly && !s.starred) return false;
    if (!keyword.trim()) return true;
    const k = keyword.trim();
    return [s.heading, s.body, s.feeling, s.question, s.note].some((x) => x.includes(k));
  });

  const copySummary = async () => {
    if (!selected) return;
    const text = [
      `《${selected.title}》场景笔记`,
      ...selected.scenes.map((s) =>
        `\n${s.heading}${s.timeLabel ? `（${s.timeLabel}）` : ""}\n感想：${s.feeling}\n提问：${s.question}${s.note ? `\n笔记：${s.note}` : ""}`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setNotice("笔记摘要已复制，可以粘贴到任何地方。");
    } catch {
      setNotice("复制失败，浏览器未授权剪贴板。");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif-sc text-xl font-bold">视频文字稿 · 分场景笔记</h2>
        <button type="button" className={btnPrimary} onClick={() => setShowForm((v) => !v)}>
          {showForm ? "收起" : "＋ 粘贴新文字稿"}
        </button>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        粘贴带时间戳或分段的文字稿，自动切成场景，每段配一句感想和一个提问，你再补自己的笔记。
      </p>

      {showForm && (
        <form className="mt-4 grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) { setNotice("先给这篇文字稿起个标题。"); return; }
            if (raw.trim().length < 10) { setNotice("文字稿太短了，多粘贴一点内容。"); return; }
            create.mutate();
          }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="标题">
              <input aria-label="文字稿标题" className={inputCls} value={title} {...FIELDS.createTranscript.title}
                placeholder="例如：某纪录片第 3 集" onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="来源（选填）">
              <input aria-label="文字稿来源" className={inputCls} value={source} {...FIELDS.createTranscript.source}
                placeholder="平台 / 作者 / 链接备注" onChange={(e) => setSource(e.target.value)} />
            </Field>
          </div>
          <Field label="文字稿全文">
            <textarea aria-label="文字稿全文" className={`${inputCls} min-h-44 leading-relaxed`}
              value={raw} {...FIELDS.createTranscript.raw}
              placeholder={"把字幕或转写稿粘贴到这里。\n支持 [00:12] 这类时间戳、\n“场景一：…”这类标记，\n也可以直接按段落粘贴。"}
              onChange={(e) => setRaw(e.target.value)} />
          </Field>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--dim)]">{raw.length} 字</span>
            <button type="submit" className={btnPrimary} disabled={create.isPending}>
              {create.isPending ? "正在分场景并生成感想…" : "分场景并生成笔记"}
            </button>
          </div>
        </form>
      )}

      {data.transcripts.length === 0 && !showForm && (
        <div className="mt-4">
          <Empty title="还没有文字稿" hint="粘贴一段视频字幕或转写稿，这里会把它切成场景，逐段生成感想与提问。"
            action={<button type="button" className={btnPrimary} onClick={() => setShowForm(true)}>粘贴第一篇</button>} />
        </div>
      )}

      {data.transcripts.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" role="list" aria-label="文字稿列表">
          {data.transcripts.map((t) => (
            <button key={t.id} type="button" aria-pressed={selected?.id === t.id}
              onClick={() => setSelectedId(t.id)}
              className={`max-w-full rounded-full border px-4 py-2 text-left text-sm transition active:scale-[0.98] ${
                selected?.id === t.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}>
              {t.title}
              <span className="ml-1.5 opacity-70">{t.scenes.length} 段</span>
              {t.isSample && <span className="ml-1.5 rounded bg-black/15 px-1 text-xs">示例</span>}
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm text-[var(--dim)]">
              {selected.source ? `来源：${selected.source} · ` : ""}
              共 {selected.scenes.length} 个场景 · 星标 {selected.scenes.filter((s) => s.starred).length}
            </p>
            <button type="button" className={btnGhost} onClick={copySummary}>复制笔记摘要</button>
            <button type="button" className={btnGhost} disabled={reannotate.isPending}
              onClick={() => reannotate.mutate(selected.id)}>
              {reannotate.isPending ? "生成中…" : "重生成感想提问"}
            </button>
            <button type="button" className={btnDanger} disabled={remove.isPending}
              onClick={() => remove.mutate(selected.id)}>删除本篇</button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input aria-label="搜索场景" className={`${inputCls} min-w-40 flex-1`} value={keyword}
              placeholder="搜索场景内容、感想、提问…" onChange={(e) => setKeyword(e.target.value)} />
            <label className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm">
              <input type="checkbox" aria-label="只看星标" checked={starredOnly}
                onChange={(e) => setStarredOnly(e.target.checked)} />
              只看星标 ★
            </label>
          </div>

          <div className="mt-4 grid gap-3">
            {scenes.map((s) => (
              <SceneCard key={s.id} scene={s} invalidate={invalidate} onError={onError} setNotice={setNotice} />
            ))}
            {scenes.length === 0 && (
              <Empty title="没有匹配的场景" hint="换个关键词，或取消“只看星标”再看看。" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SceneCard({ scene, invalidate, onError, setNotice }: {
  scene: Scene; invalidate: () => void; onError: (e: unknown) => void; setNotice: (s: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [heading, setHeading] = useState(scene.heading);
  const [feeling, setFeeling] = useState(scene.feeling);
  const [question, setQuestion] = useState(scene.question);
  const [note, setNote] = useState(scene.note);
  const [expanded, setExpanded] = useState(scene.body.length <= 220);

  useEffect(() => {
    if (!editing) {
      setHeading(scene.heading); setFeeling(scene.feeling);
      setQuestion(scene.question); setNote(scene.note);
    }
  }, [scene, editing]);

  const save = useMutation({
    mutationFn: (starred: boolean) => api.updateScene({
      id: scene.id, heading, feeling, question, note, starred,
    }),
    onSuccess: () => { setEditing(false); invalidate(); },
    onError,
  });

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-start gap-2">
        <h3 className="font-serif-sc min-w-0 flex-1 text-base font-bold">
          {scene.heading}
          {scene.timeLabel && (
            <span className="font-mono-num ml-2 rounded bg-[var(--surface2)] px-1.5 py-0.5 text-xs font-normal text-[var(--dim)]">
              {scene.timeLabel}
            </span>
          )}
        </h3>
        <button type="button" aria-label={scene.starred ? "取消星标" : "星标这一段"}
          aria-pressed={scene.starred}
          className="shrink-0 rounded-full px-2 text-xl leading-none"
          style={{ color: scene.starred ? "#b7791f" : "var(--dim)" }}
          onClick={() => save.mutate(!scene.starred)}>
          {scene.starred ? "★" : "☆"}
        </button>
      </div>

      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--dim)]">
        {expanded ? scene.body : `${scene.body.slice(0, 220)}…`}
      </p>
      {scene.body.length > 220 && (
        <button type="button" className="mt-1 px-1 text-sm text-[var(--accent)]"
          onClick={() => setExpanded((v) => !v)}>
          {expanded ? "收起原文" : "展开原文"}
        </button>
      )}

      {!editing ? (
        <div className="mt-3 grid gap-2.5">
          <p className="rounded-xl bg-[var(--surface2)] px-3.5 py-3 text-sm leading-relaxed">
            <span className="mr-2 font-bold text-[var(--green)]">感想</span>{scene.feeling || "（待补充）"}
          </p>
          <p className="rounded-xl bg-[var(--surface2)] px-3.5 py-3 text-sm leading-relaxed">
            <span className="mr-2 font-bold text-[var(--red)]">提问</span>{scene.question || "（待补充）"}
          </p>
          {scene.note && (
            <p className="rounded-xl border border-dashed border-[var(--border)] px-3.5 py-3 text-sm leading-relaxed">
              <span className="mr-2 font-bold text-[var(--accent)]">我的笔记</span>
              <span className="whitespace-pre-wrap">{scene.note}</span>
            </p>
          )}
          <div>
            <button type="button" className={btnGhost} onClick={() => setEditing(true)}>
              编辑感想 / 提问 / 笔记
            </button>
          </div>
        </div>
      ) : (
        <form className="mt-3 grid gap-3" onSubmit={(e) => { e.preventDefault(); save.mutate(scene.starred); }}>
          <Field label="场景标题">
            <input aria-label="场景标题" className={inputCls} value={heading} {...FIELDS.updateScene.heading}
              onChange={(e) => setHeading(e.target.value)} />
          </Field>
          <Field label="感想">
            <textarea aria-label="感想" className={`${inputCls} min-h-20`} value={feeling} {...FIELDS.updateScene.feeling}
              onChange={(e) => setFeeling(e.target.value)} />
          </Field>
          <Field label="提问">
            <textarea aria-label="提问" className={`${inputCls} min-h-20`} value={question} {...FIELDS.updateScene.question}
              onChange={(e) => setQuestion(e.target.value)} />
          </Field>
          <Field label="我的笔记">
            <textarea aria-label="我的笔记" className={`${inputCls} min-h-20`} value={note} {...FIELDS.updateScene.note}
              placeholder="查证结果、联想、待办…" onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary} disabled={save.isPending}>
              {save.isPending ? "保存中…" : "保存"}
            </button>
            <button type="button" className={btnGhost}
              onClick={() => { setEditing(false); setNotice("已取消编辑。"); }}>取消</button>
          </div>
        </form>
      )}
    </article>
  );
}

// ================= 家族树 =================
function FamilyTab({ data, invalidate, onError, setNotice }: TabProps) {
  const [editing, setEditing] = useState<Member | "new" | null>(
    data.members.length === 0 ? "new" : null,
  );
  const members = data.members;
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const childrenOf = useMemo(() => {
    const map = new Map<number | null, Member[]>();
    for (const m of members) {
      const key = m.parentId !== null && byId.has(m.parentId) ? m.parentId : null;
      map.set(key, [...(map.get(key) ?? []), m]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.birthYear ?? 9999) - (b.birthYear ?? 9999) || a.id - b.id);
    }
    return map;
  }, [members, byId]);

  const generations = useMemo(() => {
    const depth = (m: Member, seen: Set<number>): number => {
      if (m.parentId === null || !byId.has(m.parentId) || seen.has(m.id)) return 1;
      seen.add(m.id);
      const parent = byId.get(m.parentId);
      return parent ? depth(parent, seen) + 1 : 1;
    };
    return members.length ? Math.max(...members.map((m) => depth(m, new Set()))) : 0;
  }, [members, byId]);

  const remove = useMutation({
    mutationFn: (id: number) => api.deleteMember({ id }),
    onSuccess: () => { setNotice("成员已删除，其子女已变为顶层节点。"); setEditing(null); invalidate(); },
    onError,
  });

  const renderNode = (m: Member, depth: number, seen: Set<number>): ReactNode => {
    if (seen.has(m.id)) return null;
    const nextSeen = new Set(seen).add(m.id);
    const kids = childrenOf.get(m.id) ?? [];
    return (
      <li key={m.id} className="relative">
        <div className="flex items-stretch gap-2.5">
          {depth > 0 && <span aria-hidden className="mt-5 h-px w-4 shrink-0 bg-[var(--border)]" />}
          <button type="button" onClick={() => setEditing(m)}
            aria-label={`编辑 ${m.name}`}
            className="min-w-0 flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left transition active:scale-[0.99]">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-serif-sc text-base font-bold">{m.name}</span>
              {m.relation && (
                <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs text-[var(--dim)]">{m.relation}</span>
              )}
              {m.birthYear && <span className="font-mono-num text-xs text-[var(--dim)]">{m.birthYear} 年生</span>}
              {m.isSample && <span className="rounded bg-[var(--surface2)] px-1 text-xs text-[var(--dim)]">示例</span>}
            </span>
            {m.partnerName && (
              <span className="mt-1 block text-sm text-[var(--dim)]">配偶：{m.partnerName}</span>
            )}
            {m.note && <span className="mt-1 block text-sm leading-relaxed">{m.note}</span>}
          </button>
        </div>
        {kids.length > 0 && (
          <ul className="ml-5 mt-2.5 grid gap-2.5 border-l border-[var(--border)] pl-3 sm:ml-8">
            {kids.map((k) => renderNode(k, depth + 1, nextSeen))}
          </ul>
        )}
      </li>
    );
  };

  const roots = childrenOf.get(null) ?? [];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif-sc text-xl font-bold">家族树</h2>
        <button type="button" className={btnPrimary} onClick={() => setEditing("new")}>
          ＋ 添加成员
        </button>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {members.length > 0
          ? `共 ${members.length} 位成员 · ${generations} 代 · 点任意一位即可编辑关系`
          : "从最年长的长辈开始，一代一代往下添。"}
      </p>

      {editing !== null && (
        <MemberForm
          key={editing === "new" ? "new" : editing.id}
          member={editing === "new" ? null : editing}
          members={members}
          onClose={() => setEditing(null)}
          onSaved={(msg) => { setNotice(msg); setEditing(null); invalidate(); }}
          onDelete={editing !== "new" ? () => remove.mutate(editing.id) : undefined}
          deleting={remove.isPending}
          onError={onError}
          setNotice={setNotice}
        />
      )}

      {members.length === 0 && editing === null && (
        <div className="mt-4">
          <Empty title="家族树还是空的" hint="先添加一位长辈作为根，再为他添加子女，树就会一层层长出来。"
            action={<button type="button" className={btnPrimary} onClick={() => setEditing("new")}>添加第一位成员</button>} />
        </div>
      )}

      {roots.length > 0 && (
        <ul className="mt-4 grid gap-3">
          {roots.map((m) => renderNode(m, 0, new Set()))}
        </ul>
      )}
    </div>
  );
}

function MemberForm({ member, members, onClose, onSaved, onDelete, deleting, onError, setNotice }: {
  member: Member | null;
  members: Member[];
  onClose: () => void;
  onSaved: (msg: string) => void;
  onDelete?: () => void;
  deleting: boolean;
  onError: (e: unknown) => void;
  setNotice: (s: string) => void;
}) {
  const [name, setName] = useState(member?.name ?? "");
  const [relation, setRelation] = useState(member?.relation ?? "");
  const [birthYear, setBirthYear] = useState(member?.birthYear ? String(member.birthYear) : "");
  const [parentId, setParentId] = useState<string>(
    member?.parentId !== null && member?.parentId !== undefined ? String(member.parentId) : "",
  );
  const [partnerName, setPartnerName] = useState(member?.partnerName ?? "");
  const [note, setNote] = useState(member?.note ?? "");

  const save = useMutation({
    mutationFn: () => api.saveMember({
      id: member?.id ?? null,
      name: name.trim(),
      relation: relation.trim(),
      birthYear: birthYear.trim() ? Number(birthYear) : null,
      parentId: parentId ? Number(parentId) : null,
      partnerName: partnerName.trim(),
      note,
    }),
    onSuccess: () => onSaved(member ? "成员信息已更新。" : "新成员已加入家族树。"),
    onError,
  });

  const parentOptions = members.filter((m) => m.id !== member?.id);

  return (
    <form className="mt-4 grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) { setNotice("请填写姓名。"); return; }
        if (birthYear.trim() && (!/^\d{4}$/.test(birthYear.trim()))) {
          setNotice("出生年份请填四位数字，例如 1974。"); return;
        }
        save.mutate();
      }}>
      <h3 className="font-serif-sc font-bold">{member ? `编辑 ${member.name}` : "添加成员"}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="姓名">
          <input aria-label="成员姓名" className={inputCls} value={name} {...FIELDS.saveMember.name}
            placeholder="例如：林守义" onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="与我的关系（选填）">
          <input aria-label="与我的关系" className={inputCls} value={relation} {...FIELDS.saveMember.relation}
            placeholder="祖父 / 母亲 / 姑姑 / 本人…" onChange={(e) => setRelation(e.target.value)} />
        </Field>
        <Field label="出生年份（选填）">
          <input aria-label="出生年份" className={inputCls} value={birthYear} {...FIELDS.saveMember.birthYear}
            placeholder="例如：1948" onChange={(e) => setBirthYear(e.target.value)} />
        </Field>
        <Field label="父亲或母亲（上级节点）">
          <select aria-label="父亲或母亲" className={inputCls} value={parentId}
            onChange={(e) => setParentId(e.target.value)}>
            <option value="">无（作为家族树的根）</option>
            {parentOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}{m.relation ? `（${m.relation}）` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="配偶姓名（选填）">
          <input aria-label="配偶姓名" className={inputCls} value={partnerName} {...FIELDS.saveMember.partnerName}
            onChange={(e) => setPartnerName(e.target.value)} />
        </Field>
        <Field label="备注 / 小故事（选填）">
          <input aria-label="成员备注" className={inputCls} value={note} {...FIELDS.saveMember.note}
            placeholder="职业、爱好、值得记住的事…" onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnPrimary} disabled={save.isPending}>
          {save.isPending ? "保存中…" : "保存成员"}
        </button>
        <button type="button" className={btnGhost} onClick={onClose}>取消</button>
        {onDelete && (
          <button type="button" className={`${btnDanger} ml-auto`} disabled={deleting} onClick={onDelete}>
            删除这位成员
          </button>
        )}
      </div>
    </form>
  );
}

// ================= 离散对数 =================
function isPrime(n: number): boolean {
  if (n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return false;
  return true;
}
function factorize(n: number): [number, number][] {
  const out: [number, number][] = [];
  let x = n;
  for (let p = 2; p * p <= x; p += p === 2 ? 1 : 2) {
    if (x % p === 0) {
      let c = 0;
      while (x % p === 0) { x /= p; c++; }
      out.push([p, c]);
    }
  }
  if (x > 1) out.push([x, 1]);
  return out;
}
function modPow(base: number, exp: number, mod: number): number {
  let result = 1n;
  let b = BigInt(base % mod);
  let e = BigInt(exp);
  const m = BigInt(mod);
  while (e > 0n) {
    if (e & 1n) result = (result * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return Number(result);
}
function orderOf(g: number, p: number): number {
  const phi = p - 1;
  let ord = phi;
  for (const [q] of factorize(phi)) {
    while (ord % q === 0 && modPow(g, ord / q, p) === 1) ord /= q;
  }
  return ord;
}
function primitiveRoots(p: number): number[] {
  if (p > 2000) return [];
  const phi = p - 1;
  const primeFactors = factorize(phi).map(([q]) => q);
  const roots: number[] = [];
  for (let g = 2; g < p; g++) {
    if (primeFactors.every((q) => modPow(g, phi / q, p) !== 1)) roots.push(g);
  }
  return roots;
}
function bsgs(g: number, h: number, p: number): number | null {
  const m = Math.ceil(Math.sqrt(p));
  const table = new Map<number, number>();
  let cur = 1 % p;
  for (let j = 0; j < m; j++) {
    if (!table.has(cur)) table.set(cur, j);
    cur = Number((BigInt(cur) * BigInt(g)) % BigInt(p));
  }
  const factor = modPow(g, p - 1 - (m % (p - 1)), p); // g^{-m}
  let gamma = h % p;
  for (let i = 0; i <= m; i++) {
    const j = table.get(gamma);
    if (j !== undefined) {
      const x = i * m + j;
      if (modPow(g, x, p) === h % p) return x;
    }
    gamma = Number((BigInt(gamma) * BigInt(factor)) % BigInt(p));
  }
  return null;
}
function nextPrime(from: number): number {
  let n = Math.max(3, from + 1);
  while (!isPrime(n)) n++;
  return n;
}

const PRESETS = [
  { p: 23, g: 5, label: "p=23, g=5 经典小例" },
  { p: 47, g: 5, label: "p=47, g=5" },
  { p: 101, g: 2, label: "p=101, g=2" },
  { p: 257, g: 3, label: "p=257, g=3" },
  { p: 1009, g: 11, label: "p=1009, g=11" },
];

function DlogTab({ data, invalidate, onError, setNotice }: TabProps) {
  const [pInput, setPInput] = useState("23");
  const [gInput, setGInput] = useState("5");
  const [hInput, setHInput] = useState("8");
  const [highlight, setHighlight] = useState<number | null>(null);

  const p = Number(pInput);
  const g = Number(gInput);
  const h = Number(hInput);
  const pValid = Number.isInteger(p) && p >= 3 && p <= 100_000_000;
  const prime = pValid && isPrime(p);
  const gValid = prime && Number.isInteger(g) && g >= 1 && g < p;
  const ord = gValid ? orderOf(g, p) : null;
  const isPrimitive = ord !== null && ord === p - 1;
  const roots = prime ? primitiveRoots(p) : [];
  const phiFactors = prime ? factorize(p - 1) : [];

  const table = useMemo(() => {
    if (!gValid || p > 1010) return null;
    const rows: { k: number; v: number }[] = [];
    let cur = 1 % p;
    for (let k = 0; k < p - 1; k++) {
      rows.push({ k, v: cur });
      cur = (cur * g) % p;
    }
    return rows;
  }, [gValid, p, g]);

  const solution = useMemo(() => {
    if (!gValid || !Number.isInteger(h) || h < 1 || h >= p) return undefined;
    return bsgs(g, h, p);
  }, [gValid, g, h, p]);

  const save = useMutation({
    mutationFn: () => api.saveDlog({ p, g, label: isPrimitive ? "原根" : `阶 ${ord ?? "?"}` }),
    onSuccess: () => { setNotice(`已收藏 p=${p}, g=${g}。`); invalidate(); },
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteDlog({ id }),
    onSuccess: () => { setNotice("收藏已删除。"); invalidate(); },
    onError,
  });

  const applyPreset = (pp: number, gg: number) => {
    setPInput(String(pp)); setGInput(String(gg)); setHighlight(null);
  };

  return (
    <div>
      <h2 className="font-serif-sc text-xl font-bold">离散对数索引表</h2>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
        在模质数 p 的世界里，g<sup>k</sup> mod p 会循环。给定 g 和 h，反求 k 就是离散对数问题——小 p 可以查表，大 p 就只能硬算，这正是许多密码系统的根基。
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {PRESETS.map((pr) => (
          <button key={pr.label} type="button" className={btnGhost}
            onClick={() => applyPreset(pr.p, pr.g)}>{pr.label}</button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <Field label="质数 p">
          <input aria-label="质数 p" className={`${inputCls} font-mono-num`} value={pInput} {...FIELDS.saveDlog.p} onChange={(e) => { setPInput(e.target.value); setHighlight(null); }} />
        </Field>
        <Field label="底数 g">
          <input aria-label="底数 g" className={`${inputCls} font-mono-num`} value={gInput} {...FIELDS.saveDlog.g} onChange={(e) => { setGInput(e.target.value); setHighlight(null); }} />
        </Field>
        <Field label="目标 h">
          <input aria-label="目标 h" className={`${inputCls} font-mono-num`} value={hInput}
            inputMode="numeric" onChange={(e) => setHInput(e.target.value)} />
        </Field>
        <div className="col-span-3 flex flex-wrap gap-2">
          <button type="button" className={btnGhost}
            onClick={() => { if (pValid) setPInput(String(nextPrime(p))); }}>
            p 取下一个质数
          </button>
          {roots.length > 0 && (
            <button type="button" className={btnGhost}
              onClick={() => { const r = roots[0]; if (r) setGInput(String(r)); }}>
              g 取最小原根 {roots[0]}
            </button>
          )}
          <button type="button" className={`${btnPrimary} ml-auto`} disabled={!gValid || save.isPending}
            onClick={() => save.mutate()}>
            收藏这组参数
          </button>
        </div>
      </div>

      {!pValid && <p className="mt-3 text-sm text-[var(--red)]">p 需要是 3 到 1 亿之间的整数。</p>}
      {pValid && !prime && (
        <p className="mt-3 text-sm text-[var(--red)]">
          {p} 不是质数（{p} = {factorize(p).map(([q, c]) => (c > 1 ? `${q}^${c}` : `${q}`)).join(" × ")}）。
          点「p 取下一个质数」试试 {nextPrime(p)}。
        </p>
      )}
      {prime && !gValid && (
        <p className="mt-3 text-sm text-[var(--red)]">g 需要在 1 到 {p - 1} 之间。</p>
      )}

      {gValid && ord !== null && (
        <div className="mt-4 grid gap-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm leading-relaxed">
            <p>
              p = <b className="font-mono-num">{p}</b>（质数），p − 1 ={" "}
              <span className="font-mono-num">
                {phiFactors.map(([q, c]) => (c > 1 ? `${q}^${c}` : `${q}`)).join(" × ")}
              </span>
            </p>
            <p className="mt-1.5">
              g = <b className="font-mono-num">{g}</b> 的阶是{" "}
              <b className="font-mono-num">{ord}</b>
              {isPrimitive
                ? <span className="ml-2 rounded-full bg-[var(--green)] px-2 py-0.5 text-xs font-bold text-white">原根 ✓ 能生成全部非零余数</span>
                : <span className="ml-2 rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs">不是原根，只覆盖 {(ord / (p - 1) * 100).toFixed(0)}% 的余数</span>}
            </p>
            {roots.length > 0 && (
              <p className="mt-1.5 text-[var(--dim)]">
                p={p} 共有 {roots.length} 个原根：
                <span className="font-mono-num"> {roots.slice(0, 24).join(", ")}{roots.length > 24 ? " …" : ""}</span>
                <span className="mt-1 flex flex-wrap gap-1.5">
                  {roots.slice(0, 12).map((r) => (
                    <button key={r} type="button" aria-label={`把 g 设为原根 ${r}`}
                      className="font-mono-num rounded-full border border-[var(--border)] px-2.5 py-1 text-xs"
                      onClick={() => setGInput(String(r))}>g={r}</button>
                  ))}
                </span>
              </p>
            )}
            <p className="mt-2 rounded-xl bg-[var(--surface2)] px-3.5 py-3">
              {solution === undefined
                ? <>在上方填一个 1 到 {p - 1} 之间的 h，这里会反求 k 使 {g}<sup>k</sup> ≡ h (mod {p})。</>
                : solution === null
                  ? <>{g}<sup>k</sup> ≡ {h} (mod {p}) <b>无解</b>——{h} 不在 g 生成的子群里。换个原根作 g 就一定有解。</>
                  : <>{g}<sup>{solution}</sup> ≡ <b>{h}</b> (mod {p})，所以 log<sub>{g}</sub> {h} = <b className="font-mono-num">{solution}</b>
                      {table ? "（已在下表高亮）" : "（大步小步算法求得）"}。</>}
            </p>
          </div>

          {table ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="font-serif-sc font-bold">
                索引表：k → {g}<sup>k</sup> mod {p}
              </h3>
              <p className="mt-1 text-xs text-[var(--dim)]">点任意格子高亮；求解 h 时命中的格子会自动标红。</p>
              <div className="font-mono-num mt-3 grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                {table.map(({ k, v }) => {
                  const isSolution = solution !== null && solution !== undefined && k === solution;
                  const isHi = highlight === k;
                  return (
                    <button key={k} type="button"
                      aria-label={`${g} 的 ${k} 次方模 ${p} 等于 ${v}`}
                      onClick={() => setHighlight(isHi ? null : k)}
                      className="rounded-lg border px-1 py-2 text-center text-sm transition active:scale-[0.97]"
                      style={{
                        borderColor: isSolution ? "var(--red)" : "var(--border)",
                        background: isSolution
                          ? "var(--red)"
                          : isHi ? "var(--surface2)" : "transparent",
                        color: isSolution ? "#fff" : "var(--text)",
                      }}>
                      <span className="block text-[11px] opacity-60">k={k}</span>
                      <span className="block font-bold">{v}</span>
                    </button>
                  );
                })}
              </div>
              {highlight !== null && table[highlight] && (
                <p className="font-mono-num mt-3 text-sm">
                  {g}^{highlight} mod {p} = {table[highlight].v}
                </p>
              )}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-5 text-center text-sm text-[var(--dim)]">
              p 太大，索引表有 {p - 1} 格就不全画了——这正是离散对数难算的原因。上方的求解仍可用（大步小步算法）。
            </p>
          )}
        </div>
      )}

      {data.dlogSaves.length > 0 && (
        <div className="mt-5">
          <h3 className="font-serif-sc font-bold">收藏的参数</h3>
          <ul className="mt-2 grid gap-2">
            {data.dlogSaves.map((d) => (
              <li key={d.id} className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
                <button type="button" className="font-mono-num min-w-0 flex-1 text-left text-sm"
                  aria-label={`载入收藏 p=${d.p} g=${d.g}`}
                  onClick={() => applyPreset(d.p, d.g)}>
                  p={d.p}, g={d.g}
                  {d.label && <span className="ml-2 text-[var(--dim)]">{d.label}</span>}
                </button>
                <button type="button" aria-label={`删除收藏 p=${d.p} g=${d.g}`}
                  className="px-2 text-[var(--red)]" onClick={() => remove.mutate(d.id)}>删除</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ================= 分身论坛 =================
function ForumTab({ data, invalidate, onError, setNotice }: TabProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingPersona, setEditingPersona] = useState<Persona | "new" | null>(
    data.personas.length === 0 ? "new" : null,
  );
  const [showThreadForm, setShowThreadForm] = useState(false);
  const [threadTitle, setThreadTitle] = useState("");
  const [threadTopic, setThreadTopic] = useState("");
  const [draft, setDraft] = useState("");
  const [watching, setWatching] = useState(false);
  const postsEndRef = useRef<HTMLDivElement | null>(null);

  const thread = data.threads.find((t) => t.id === selectedId) ?? data.threads[0] ?? null;
  const personaById = useMemo(
    () => new Map(data.personas.map((p) => [p.id, p])),
    [data.personas],
  );

  const createThread = useMutation({
    mutationFn: () => api.createThread({ title: threadTitle.trim(), topic: threadTopic.trim() }),
    onSuccess: (r) => {
      setNotice("新帖已开，分身们已经聊起来了。");
      setThreadTitle(""); setThreadTopic(""); setShowThreadForm(false);
      setSelectedId(r.id);
      invalidate();
    },
    onError,
  });
  const autoReply = useMutation({
    mutationFn: (args: { threadId: number; personaId: number | null }) => api.autoReply(args),
    onSuccess: () => invalidate(),
    onError: (e) => { setWatching(false); onError(e); },
  });
  const userPost = useMutation({
    mutationFn: () => api.userPost({ threadId: thread?.id ?? 0, body: draft.trim() }),
    onSuccess: () => { setDraft(""); invalidate(); },
    onError,
  });
  const removeThread = useMutation({
    mutationFn: (id: number) => api.deleteThread({ id }),
    onSuccess: () => { setNotice("帖子已删除。"); setSelectedId(null); setWatching(false); invalidate(); },
    onError,
  });

  const autoReplyRef = useRef(autoReply);
  autoReplyRef.current = autoReply;
  const threadId = thread?.id ?? null;
  useEffect(() => {
    if (!watching || threadId === null) return;
    const timer = setInterval(() => {
      if (!autoReplyRef.current.isPending) {
        autoReplyRef.current.mutate({ threadId, personaId: null });
      }
    }, 4500);
    return () => clearInterval(timer);
  }, [watching, threadId]);

  const postCount = thread?.posts.length ?? 0;
  useEffect(() => {
    if (watching) postsEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [postCount, watching]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif-sc text-xl font-bold">论坛分身围观</h2>
        <div className="flex gap-2">
          <button type="button" className={btnGhost} onClick={() => setEditingPersona("new")}>
            ＋ 新分身
          </button>
          <button type="button" className={btnPrimary}
            onClick={() => setShowThreadForm((v) => !v)}>
            {showThreadForm ? "收起" : "开新帖"}
          </button>
        </div>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        给每个分身一种人格和立场，开个话题，他们就会自动互回，你在旁边围观，忍不住也可以插话。
      </p>

      {data.personas.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="分身列表">
          {data.personas.map((p) => (
            <button key={p.id} type="button" aria-label={`编辑分身 ${p.name}`}
              onClick={() => setEditingPersona(p)}
              className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-1.5 pr-3.5 text-sm transition active:scale-[0.98]">
              <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ background: p.color }}>
                {p.name.slice(0, 1)}
              </span>
              {p.name}
              <span className="text-xs text-[var(--dim)]">{p.style}</span>
              {p.isSample && <span className="rounded bg-[var(--surface2)] px-1 text-xs text-[var(--dim)]">示例</span>}
            </button>
          ))}
        </div>
      )}

      {editingPersona !== null && (
        <PersonaForm
          key={editingPersona === "new" ? "new" : editingPersona.id}
          persona={editingPersona === "new" ? null : editingPersona}
          onClose={() => setEditingPersona(null)}
          onSaved={(msg) => { setNotice(msg); setEditingPersona(null); invalidate(); }}
          onError={onError}
          setNotice={setNotice}
        />
      )}

      {showThreadForm && (
        <form className="mt-4 grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!threadTitle.trim()) { setNotice("先给帖子起个标题。"); return; }
            if (data.personas.length === 0) { setNotice("先创建至少一个分身。"); return; }
            createThread.mutate();
          }}>
          <Field label="帖子标题">
            <input aria-label="帖子标题" className={inputCls} value={threadTitle} {...FIELDS.createThread.title}
              placeholder="例如：小城的清晨还值得记录吗？" onChange={(e) => setThreadTitle(e.target.value)} />
          </Field>
          <Field label="话题关键词（选填，分身会围绕它发言）">
            <input aria-label="话题关键词" className={inputCls} value={threadTopic} {...FIELDS.createThread.topic}
              placeholder="例如：小城清晨的记录" onChange={(e) => setThreadTopic(e.target.value)} />
          </Field>
          <div>
            <button type="submit" className={btnPrimary} disabled={createThread.isPending}>
              {createThread.isPending ? "开帖中…" : "开帖并让分身聊起来"}
            </button>
          </div>
        </form>
      )}

      {data.threads.length === 0 && !showThreadForm && (
        <div className="mt-4">
          <Empty title="论坛还很安静" hint="先捏几个分身（考据派、杠精、和事佬…），再开一个话题帖，他们就会自己聊起来。"
            action={
              <>
                <button type="button" className={btnGhost} onClick={() => setEditingPersona("new")}>捏个分身</button>
                <button type="button" className={btnPrimary} onClick={() => setShowThreadForm(true)}>开第一帖</button>
              </>
            } />
        </div>
      )}

      {data.threads.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="帖子列表">
          {data.threads.map((t) => (
            <button key={t.id} type="button" aria-pressed={thread?.id === t.id}
              onClick={() => { setSelectedId(t.id); setWatching(false); }}
              className={`max-w-full rounded-full border px-4 py-2 text-left text-sm transition active:scale-[0.98] ${
                thread?.id === t.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}>
              {t.title}
              <span className="ml-1.5 opacity-70">{t.posts.length} 楼</span>
              {t.isSample && <span className="ml-1.5 rounded bg-black/15 px-1 text-xs">示例</span>}
            </button>
          ))}
        </div>
      )}

      {thread && (
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm text-[var(--dim)]">
              话题：{thread.topic || thread.title} · 共 {thread.posts.length} 楼
            </p>
            <button type="button" className={btnGhost} disabled={autoReply.isPending || data.personas.length === 0}
              onClick={() => autoReply.mutate({ threadId: thread.id, personaId: null })}>
              {autoReply.isPending ? "互回中…" : "分身互回一轮"}
            </button>
            <button type="button" aria-pressed={watching}
              className={watching ? btnPrimary : btnGhost}
              disabled={data.personas.length === 0}
              onClick={() => setWatching((v) => !v)}>
              {watching ? "⏸ 停止围观" : "▶ 自动围观"}
            </button>
            <button type="button" className={btnDanger} disabled={removeThread.isPending}
              onClick={() => removeThread.mutate(thread.id)}>删帖</button>
          </div>
          {watching && (
            <p role="status" className="mt-2 text-sm text-[var(--green)]">
              围观中：分身们每隔几秒互回一轮，点「停止围观」暂停。
            </p>
          )}

          <ol className="mt-4 grid gap-3" aria-label="帖子回复">
            {thread.posts.map((post, i) => {
              const persona = post.personaId !== null ? personaById.get(post.personaId) : undefined;
              const isUser = post.kind === "user";
              const color = persona?.color ?? (isUser ? "var(--green)" : "#888");
              return (
                <li key={post.id}
                  className={`rounded-2xl border p-4 ${
                    isUser
                      ? "border-[var(--green)] bg-[var(--surface)]"
                      : "border-[var(--border)] bg-[var(--surface)]"
                  }`}>
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                      style={{ background: color }}>
                      {post.authorName.slice(0, 1)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">
                        {post.authorName}
                        {post.kind === "opener" && (
                          <span className="ml-2 rounded bg-[var(--red)] px-1.5 py-0.5 text-xs text-white">楼主</span>
                        )}
                        {isUser && (
                          <span className="ml-2 rounded bg-[var(--green)] px-1.5 py-0.5 text-xs text-white">我</span>
                        )}
                        {persona && <span className="ml-2 text-xs font-normal text-[var(--dim)]">{persona.style}</span>}
                      </p>
                      <p className="text-xs text-[var(--dim)]">
                        {i + 1} 楼 · {new Date(post.createdAt).toLocaleString("zh-CN", {
                          month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
                        })}
                      </p>
                    </div>
                    {persona && !isUser && (
                      <button type="button" className="shrink-0 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs"
                        aria-label={`让 ${persona.name} 再回一条`}
                        disabled={autoReply.isPending}
                        onClick={() => autoReply.mutate({ threadId: thread.id, personaId: persona.id })}>
                        让 TA 再回
                      </button>
                    )}
                  </div>
                  <p className="mt-2.5 whitespace-pre-wrap text-[15px] leading-relaxed">{post.body}</p>
                </li>
              );
            })}
          </ol>
          <div ref={postsEndRef} />

          <form className="sticky bottom-3 mt-4 flex gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-lg"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) { setNotice("写点什么再发。"); return; }
              userPost.mutate();
            }}>
            <input aria-label="插话内容" className="min-w-0 flex-1 rounded-xl bg-[var(--surface2)] px-3.5 py-2.5 text-base outline-none"
              value={draft} {...FIELDS.userPost.body} placeholder="忍不住插一句…"
              onChange={(e) => setDraft(e.target.value)} />
            <button type="submit" className={`${btnPrimary} shrink-0`} disabled={userPost.isPending}>
              {userPost.isPending ? "发送中" : "发送"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function PersonaForm({ persona, onClose, onSaved, onError, setNotice }: {
  persona: Persona | null;
  onClose: () => void;
  onSaved: (msg: string) => void;
  onError: (e: unknown) => void;
  setNotice: (s: string) => void;
}) {
  const [name, setName] = useState(persona?.name ?? "");
  const [style, setStyle] = useState<(typeof STYLES)[number]>(
    (STYLES as readonly string[]).includes(persona?.style ?? "")
      ? (persona?.style as (typeof STYLES)[number])
      : "考据派",
  );
  const [stance, setStance] = useState(persona?.stance ?? "");
  const [catchphrase, setCatchphrase] = useState(persona?.catchphrase ?? "");
  const [color, setColor] = useState(persona?.color ?? COLORS[0] ?? "#1e3a5f");

  const save = useMutation({
    mutationFn: () => api.savePersona({
      id: persona?.id ?? null, name: name.trim(), style,
      stance: stance.trim(), catchphrase: catchphrase.trim(), color,
    }),
    onSuccess: () => onSaved(persona ? "分身已更新。" : "新分身已加入论坛。"),
    onError,
  });
  const remove = useMutation({
    mutationFn: () => api.deletePersona({ id: persona?.id ?? 0 }),
    onSuccess: () => onSaved("分身已删除，他发过的帖子还留着。"),
    onError,
  });

  return (
    <form className="mt-4 grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) { setNotice("请给分身起个名字。"); return; }
        save.mutate();
      }}>
      <h3 className="font-serif-sc font-bold">{persona ? `编辑分身 ${persona.name}` : "捏一个新分身"}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="分身名">
          <input aria-label="分身名" className={inputCls} value={name} {...FIELDS.savePersona.name}
            placeholder="例如：老考据" onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="人格风格">
          <select aria-label="人格风格" className={inputCls} value={style}
            onChange={(e) => setStyle(e.target.value as (typeof STYLES)[number])}>
            {STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="立场（选填，会时不时挂在嘴边）">
          <input aria-label="分身立场" className={inputCls} value={stance} {...FIELDS.savePersona.stance}
            placeholder="例如：先查证，再发言" onChange={(e) => setStance(e.target.value)} />
        </Field>
        <Field label="口头禅（选填）">
          <input aria-label="分身口头禅" className={inputCls} value={catchphrase} {...FIELDS.savePersona.catchphrase}
            placeholder="例如：喝茶，喝茶。" onChange={(e) => setCatchphrase(e.target.value)} />
        </Field>
      </div>
      <div>
        <span className={labelCls}>头像颜色</span>
        <div className="flex gap-2">
          {COLORS.map((c) => (
            <button key={c} type="button" aria-label={`头像颜色 ${c}`} aria-pressed={color === c}
              className="h-9 w-9 rounded-full transition active:scale-95"
              style={{
                background: c,
                outline: color === c ? "3px solid var(--text)" : "none",
                outlineOffset: 2,
              }}
              onClick={() => setColor(c)} />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnPrimary} disabled={save.isPending}>
          {save.isPending ? "保存中…" : "保存分身"}
        </button>
        <button type="button" className={btnGhost} onClick={onClose}>取消</button>
        {persona && (
          <button type="button" className={`${btnDanger} ml-auto`} disabled={remove.isPending}
            onClick={() => remove.mutate()}>
            删除分身
          </button>
        )}
      </div>
    </form>
  );
}

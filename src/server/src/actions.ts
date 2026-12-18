import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

// ---------- scene splitting ----------
type SceneDraft = { heading: string; timeLabel: string; body: string};

function splitScenes(raw: string): SceneDraft[] {
const text = raw.replace(/\r\n/g, "\n").trim();
if (!text) return [];
const lines = text.split("\n");
const drafts: SceneDraft[] = [];
let cur: SceneDraft | null = null;
const timeRe = new RegExp("^\\s*[\\[(]?\\s*(\\d{1,2}:\\d{2}(?::\\d{2})?)\\s*[\\])]?\\s*(.*)$");
const sceneRe = /^\s*(?:场景|镜头|第[一二三四五六七八九十\d]+[幕场段节]|Scene\s*\d+)\s*[:：、.\-]?\s*(.*)$/i;
for (const line of lines) {
const t = line.trim();
if (!t) continue;
const tm = t.match(timeRe);
const sm = t.match(sceneRe);
if (tm && tm[1]) {
if (cur && cur.body.trim()) drafts.push(cur);
cur = { heading: "", timeLabel: tm[1], body: tm[2]?? ""};
} else if (sm) {
if (cur && cur.body.trim()) drafts.push(cur);
cur = { heading: (sm[1]?? "").slice(0, 40), timeLabel: "", body: ""};
} else if (cur) {
cur.body = cur.body? `${cur.body}\n${t}`: t;
} else {
cur = { heading: "", timeLabel: "", body: t};
}
// long scene: split at ~600 chars on paragraph boundary
if (cur && cur.body.length > 900) {
drafts.push(cur);
cur = null;
}
}
if (cur && cur.body.trim()) drafts.push(cur);
// merge tiny fragments into previous
const merged: SceneDraft[] = [];
for (const d of drafts) {
const prev = merged[merged.length - 1];
if (prev && d.body.length < 30 &&!d.timeLabel &&!d.heading) {
prev.body += `\n${d.body}`;
} else merged.push(d);
}
return merged.slice(0, 40).map((d, i) => ({
heading: d.heading || `场景 ${i + 1}`,
timeLabel: d.timeLabel,
body: d.body.trim(),
}));
}

async function annotateScenes(
ctx: Ctx,
title: string,
drafts: SceneDraft[],
): Promise<{ feeling: string; question: string}[]> {
const fallback = drafts.map((d) => ({
feeling: `这一段的重点落在「${d.body.slice(0, 28)}…」，值得停下来想想它和前后段的关系。`,
question: "这段里哪个说法最需要证据支撑？如果换个角度看，结论会变吗？",
}));
if (drafts.length === 0) return fallback;
try {
const listing = drafts
.map((d, i) => `${d.body.slice(0, 500)}`)
.join("\n\n");
const out = await ctx.inference.complete(
`下面是一段视频《${title}》的文字稿，已按场景切分。请为每个场景各写一句真诚具体的感想（点出这一段打动人或值得注意之处，不要套话），再提一个能引发深入思考的提问（针对内容本身，不要问“你怎么看”这类空话）。共 ${drafts.length} 个场景，顺序一一对应。\n\n${listing}`,
{
schema: z.object({
items: z.array(z.object({ feeling: z.string(), question: z.string()})),
}),
timeout_secs: 90,
},
);
if (out.items.length === drafts.length) return out.items;
return drafts.map((d, i) => out.items[i]?? fallback[i]?? { feeling: "", question: ""});
} catch {
return fallback;
}
}

// ---------- forum local generation ----------
const STYLE_LINES: Record<string, string[]> = {
考据派: [
"先别急着下结论。关于「{topic}」，我查了下最早的说法，其实和现在流行的版本差挺多。",
"补充一个细节：{prev}提到的那点，时间线上对不上，应该是把两件事记混了。",
"这个话题每隔一阵就翻出来一次，每次说法都变一点。建议先把定义对齐再聊。",
"我把相关资料按年份排了一下，脉络其实很清楚，就是中间缺了一环。",
],
杠精: [
"不是我抬杠啊，「{topic}」这事儿真有你们说的那么重要吗？我看就是被炒起来的。",
"{prev}这话我就不爱听了，凭什么这么肯定？反例我随手就能举三个。",
"都散了吧，这楼聊到最后肯定又是不了了之，我先把话放这儿。",
"等等，你们的前提就错了。换个前提，结论完全反过来，信不信？",
],
和事佬: [
"大家说的都有道理，{prev}的角度和前面几位其实不冲突，就是侧重点不同。",
"「{topic}」这种事本来就没有标准答案，聊得开心最重要，别伤和气。",
"我总结一下目前的共识：大方向一致，分歧在细节。要不先搁置细节？",
"楼里气氛不错，继续。我泡杯茶慢慢看各位发挥。",
],
段子手: [
"「{topic}」——我愿称之为今年论坛的连续剧，更新比我追的剧还勤。",
"{prev}这发言，建议直接刻在楼门口，进楼先读三遍。",
"本来想认真回的，看完楼上笑出声，认真不起来了。",
"这楼的含金量：三成干货，七成快乐源泉，值了。",
],
数据派: [
"我粗略统计了一下，「{topic}」相关讨论里，持正面看法的约占六成，但样本有偏差，仅供参考。",
"{prev}的说法如果量化一下，置信区间其实很宽，不能当定论。",
"把时间拉长看趋势很明显，短期波动别太当真，画个图就清楚了。",
"先说结论再上数据：相关性有，因果性存疑，这点要分清。",
],
文艺派: [
"读到「{topic}」，忽然想起一句老话：所有热闹，散场后都是自己的。",
"{prev}的话让我停顿了很久。有些事，争的不是对错，是不甘心。",
"这楼像深夜的便利店，灯还亮着，各有各的心事。",
"不评价了，留一首小诗的位置给后面的人。",
],
};
const GENERIC_LINES = [
"关于「{topic}」，我的看法和{prev}不太一样，但承认他的角度有道理。",
"蹲一个后续，这楼值得收藏。",
"说个自己的经历吧，和「{topic}」正好对得上，回头细说。",
"顶一下，顺便问一句：有没有更完整的资料链接？",
];

function pick<T>(arr: T[]): T {
return arr[Math.floor(Math.random() * arr.length)]?? arr[0] as T;
}

function personaLine(
persona: { name: string; style: string; stance: string; catchphrase: string},
topic: string,
prevAuthor: string,
): string {
const bank = STYLE_LINES[persona.style]?? GENERIC_LINES;
let line = pick(bank)
.replaceAll("{topic}", topic || "这个话题")
.replaceAll("{prev}", prevAuthor || "楼上");
if (persona.stance && Math.random() < 0.45) {
line += ` 我的立场一直没变：${persona.stance}。`;
}
if (persona.catchphrase && Math.random() < 0.5) {
line += ` ${persona.catchphrase}`;
}
return line;
}

// ---------- shared shapes ----------
const profileShape = z.object({
nickname: z.string(),
focus: z.string(),
onboarded: z.boolean(),
});
const sceneShape = z.object({
id: z.number(), transcriptId: z.number(), idx: z.number(),
heading: z.string(), timeLabel: z.string(), body: z.string(),
feeling: z.string(), question: z.string(), note: z.string(), starred: z.boolean(),
});
const transcriptShape = z.object({
id: z.number(), title: z.string(), source: z.string(),
isSample: z.boolean(), createdAt: z.string(), scenes: z.array(sceneShape),
});
const memberShape = z.object({
id: z.number(), name: z.string(), relation: z.string(),
birthYear: z.number().nullable(), parentId: z.number().nullable(),
partnerName: z.string(), note: z.string(), isSample: z.boolean(),
});
const personaShape = z.object({
id: z.number(), name: z.string(), style: z.string(), stance: z.string(),
catchphrase: z.string(), color: z.string(), isSample: z.boolean(),
});
const postShape = z.object({
id: z.number(), threadId: z.number(), personaId: z.number().nullable(),
authorName: z.string(), body: z.string(), kind: z.string(), createdAt: z.string(),
});
const threadShape = z.object({
id: z.number(), title: z.string(), topic: z.string(),
isSample: z.boolean(), createdAt: z.string(), posts: z.array(postShape),
});
const dlogShape = z.object({
id: z.number(), p: z.number(), g: z.number(), label: z.string(), createdAt: z.string(),
});
const okShape = z.object({ ok: z.literal(true)});

async function loadState(ctx: Ctx) {
const db = ctx.db<typeof schema>();
const [prof] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
const tRows = await db.select().from(schema.transcripts).orderBy(desc(schema.transcripts.id));
const sRows = await db.select().from(schema.scenes).orderBy(asc(schema.scenes.idx), asc(schema.scenes.id));
const mRows = await db.select().from(schema.familyMembers).orderBy(asc(schema.familyMembers.id));
const pRows = await db.select().from(schema.personas).orderBy(asc(schema.personas.id));
const thRows = await db.select().from(schema.threads).orderBy(desc(schema.threads.id));
const postRows = await db.select().from(schema.posts).orderBy(asc(schema.posts.id));
const dRows = await db.select().from(schema.dlogSaves).orderBy(desc(schema.dlogSaves.id)).limit(30);
return {
profile: {
nickname: prof?.nickname?? "",
focus: prof?.focus?? "",
onboarded: (prof?.onboarded?? 0) === 1,
},
transcripts: tRows.map((t) => ({
id: t.id, title: t.title, source: t.source, isSample: t.isSample === 1,
createdAt: t.createdAt.toISOString(),
scenes: sRows.filter((s) => s.transcriptId === t.id).map((s) => ({
id: s.id, transcriptId: s.transcriptId, idx: s.idx, heading: s.heading,
timeLabel: s.timeLabel, body: s.body, feeling: s.feeling,
question: s.question, note: s.note, starred: s.starred === 1,
})),
})),
members: mRows.map((m) => ({
id: m.id, name: m.name, relation: m.relation, birthYear: m.birthYear,
parentId: m.parentId, partnerName: m.partnerName, note: m.note,
isSample: m.isSample === 1,
})),
personas: pRows.map((p) => ({
id: p.id, name: p.name, style: p.style, stance: p.stance,
catchphrase: p.catchphrase, color: p.color, isSample: p.isSample === 1,
})),
threads: thRows.map((t) => ({
id: t.id, title: t.title, topic: t.topic, isSample: t.isSample === 1,
createdAt: t.createdAt.toISOString(),
posts: postRows.filter((p) => p.threadId === t.id).map((p) => ({
id: p.id, threadId: p.threadId, personaId: p.personaId,
authorName: p.authorName, body: p.body, kind: p.kind,
createdAt: p.createdAt.toISOString(),
})),
})),
dlogSaves: dRows.map((d) => ({
id: d.id, p: d.p, g: d.g, label: d.label, createdAt: d.createdAt.toISOString(),
})),
};
}

const stateShape = z.object({
profile: profileShape,
transcripts: z.array(transcriptShape),
members: z.array(memberShape),
personas: z.array(personaShape),
threads: z.array(threadShape),
dlogSaves: z.array(dlogShape),
});

export const Actions = {
getState: defineAction({
description: "读取全部数据：个人资料、文字稿与场景、家族成员、论坛分身与帖子、离散对数收藏。",
request: z.object({}),
response: stateShape,
async handler(ctx) {
return loadState(ctx);
},
}),

saveProfile: defineAction({
description: "保存昵称与关注方向，并标记已完成首次引导。",
request: z.object({
nickname: z.string().trim().max(30),
focus: z.string().trim().max(60),
}),
response: okShape,
async handler(ctx, args): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
const [existing] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
if (existing) {
await db.update(schema.profile)
.set({ nickname: args.nickname, focus: args.focus, onboarded: 1})
.where(eq(schema.profile.id, 1));
} else {
await db.insert(schema.profile)
.values({ id: 1, nickname: args.nickname, focus: args.focus, onboarded: 1});
}
ctx.invalidateQueries();
return { ok: true};
},
}),

loadSample: defineAction({
description: "载入一套示例数据（文字稿、家族树、分身与论坛帖），可随时一键清空。",
request: z.object({}),
response: okShape,
async handler(ctx): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
const existing = await db.select().from(schema.transcripts)
.where(eq(schema.transcripts.isSample, 1));
if (existing.length === 0) {
const [t] = await db.insert(schema.transcripts).values({
title: "示例：一座小城的清晨（纪录片片段）",
source: "示例文字稿",
raw: "",
isSample: 1,
}).returning();
if (t) {
const sampleScenes = [
{
heading: "场景 1 · 天未亮", timeLabel: "00:12",
body: "凌晨四点半，卖豆腐的老陈已经推着车出门了。巷子里的路灯还亮着，他的影子被拉得很长。他说这条路走了三十年，闭着眼睛都不会错。",
feeling: "三十年同一条路，讲的不是勤劳，是一个人和一座城互相认领的关系。",
question: "当老陈走不动了，这条巷子的清晨会由谁来开启？",
},
{
heading: "场景 2 · 菜市场醒来", timeLabel: "02:40",
body: "五点一刻，菜市场的卷帘门次第拉开。摊主们互相打着招呼，谁家孩子考上了大学、谁家老人住院，消息比菜价传得还快。",
feeling: "菜市场其实是这座小城的新闻中心，买卖只是顺带的事。",
question: "线上买菜普及之后，这种“顺带的消息”会消失，还是会换个地方发生？",
},
{
heading: "场景 3 · 第一班公交", timeLabel: "05:05",
body: "第一班公交车停在站台，司机老周照例多等了半分钟——他知道拄拐的刘奶奶总会迟到几步。车上的人也不催，像是某种默契。",
feeling: "半分钟的等待，是小城时间观的注脚：效率之外，还留着人情的余量。",
question: "这种默契依赖的是熟人社会，还是可以被设计进大城市的系统里？",
},
];
for (const [i, s] of sampleScenes.entries()) {
await db.insert(schema.scenes).values({ transcriptId: t.id, idx: i,...s});
}
}
}
const sampleMembers = await db.select().from(schema.familyMembers)
.where(eq(schema.familyMembers.isSample, 1));
if (sampleMembers.length === 0) {
const [grandpa] = await db.insert(schema.familyMembers).values({
name: "林守义", relation: "祖父", birthYear: 1948, partnerName: "周桂兰",
note: "年轻时是木匠，家里的大衣柜就是他打的。", isSample: 1,
}).returning();
if (grandpa) {
const [dad] = await db.insert(schema.familyMembers).values({
name: "林建国", relation: "父亲", birthYear: 1974, parentId: grandpa.id,
partnerName: "王秀梅", note: "在县城教了三十年书。", isSample: 1,
}).returning();
const [aunt] = await db.insert(schema.familyMembers).values({
name: "林建芬", relation: "姑姑", birthYear: 1978, parentId: grandpa.id,
partnerName: "赵强", note: "在市里开花店。", isSample: 1,
}).returning();
if (dad) {
await db.insert(schema.familyMembers).values([
{ name: "林小满", relation: "本人", birthYear: 2002, parentId: dad.id, note: "正在整理家族故事。", isSample: 1},
{ name: "林小暑", relation: "弟弟", birthYear: 2007, parentId: dad.id, note: "喜欢打篮球。", isSample: 1},
]);
}
if (aunt) {
await db.insert(schema.familyMembers).values({
name: "赵一诺", relation: "表妹", birthYear: 2005, parentId: aunt.id,
note: "学钢琴，去年考了八级。", isSample: 1,
});
}
}
}
const samplePersonas = await db.select().from(schema.personas)
.where(eq(schema.personas.isSample, 1));
const personaSeeds = [
{ name: "老考据", style: "考据派", stance: "先查证，再发言", catchphrase: "（附出处）", color: "#1e3a5f"},
{ name: "杠上开花", style: "杠精", stance: "真理越辩越明", catchphrase: "不服来辩。", color: "#c0392b"},
{ name: "茶馆掌柜", style: "和事佬", stance: "和气生财", catchphrase: "喝茶，喝茶。", color: "#2e7d5b"},
{ name: "夜航船", style: "文艺派", stance: "慢一点没关系", catchphrase: "", color: "#6d4c9f"},
];
let personaRows = await db.select().from(schema.personas);
if (samplePersonas.length === 0) {
for (const p of personaSeeds) {
await db.insert(schema.personas).values({...p, isSample: 1});
}
personaRows = await db.select().from(schema.personas);
}
const sampleThreads = await db.select().from(schema.threads)
.where(eq(schema.threads.isSample, 1));
if (sampleThreads.length === 0 && personaRows.length > 0) {
const [th] = await db.insert(schema.threads).values({
title: "示例帖：小城的清晨还值得记录吗？",
topic: "小城清晨的记录",
isSample: 1,
}).returning();
if (th) {
const opener = personaRows[0];
if (opener) {
await db.insert(schema.posts).values({
threadId: th.id, personaId: opener.id, authorName: opener.name, kind: "opener",
body: "开个帖聊聊「小城清晨的记录」。豆腐摊、菜市场、第一班公交——这些日常到底值不值得专门拍成纪录片？各位怎么看。",
});
}
let prev = opener?.name?? "楼主";
for (const p of personaRows.slice(1)) {
await db.insert(schema.posts).values({
threadId: th.id, personaId: p.id, authorName: p.name, kind: "reply",
body: personaLine(p, "小城清晨的记录", prev),
});
prev = p.name;
}
}
}
ctx.invalidateQueries();
return { ok: true};
},
}),

clearSample: defineAction({
description: "清空全部示例数据，保留用户自己录入的内容。",
request: z.object({}),
response: okShape,
async handler(ctx): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
const sampleT = await db.select().from(schema.transcripts)
.where(eq(schema.transcripts.isSample, 1));
for (const t of sampleT) {
await db.delete(schema.scenes).where(eq(schema.scenes.transcriptId, t.id));
}
await db.delete(schema.transcripts).where(eq(schema.transcripts.isSample, 1));
const sampleTh = await db.select().from(schema.threads)
.where(eq(schema.threads.isSample, 1));
for (const t of sampleTh) {
await db.delete(schema.posts).where(eq(schema.posts.threadId, t.id));
}
await db.delete(schema.threads).where(eq(schema.threads.isSample, 1));
await db.delete(schema.personas).where(eq(schema.personas.isSample, 1));
await db.delete(schema.familyMembers).where(eq(schema.familyMembers.isSample, 1));
ctx.invalidateQueries();
return { ok: true};
},
}),

createTranscript: defineAction({
description: "粘贴视频文字稿，自动按时间戳/场景标记分段，并为每段生成感想与提问。",
request: z.object({
title: z.string().trim().min(1, "请填写标题").max(80),
source: z.string().trim().max(80).default(""),
raw: z.string().trim().min(10, "文字稿太短了").max(30000),
}),
response: z.object({ id: z.number(), sceneCount: z.number()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const drafts = splitScenes(args.raw);
const notes = await annotateScenes(ctx, args.title, drafts);
const [t] = await db.insert(schema.transcripts).values({
title: args.title, source: args.source, raw: args.raw,
}).returning();
if (!t) throw new Error("保存失败，请重试");
for (const [i, d] of drafts.entries()) {
const n = notes[i]?? { feeling: "", question: ""};
await db.insert(schema.scenes).values({
transcriptId: t.id, idx: i, heading: d.heading, timeLabel: d.timeLabel,
body: d.body, feeling: n.feeling, question: n.question,
});
}
ctx.invalidateQueries();
return { id: t.id, sceneCount: drafts.length};
},
}),

reannotate: defineAction({
description: "为某篇文字稿的全部场景重新生成感想与提问（会覆盖现有的感想与提问，笔记保留）。",
request: z.object({ transcriptId: z.number().int()}),
response: okShape,
async handler(ctx, args): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
const [t] = await db.select().from(schema.transcripts)
.where(eq(schema.transcripts.id, args.transcriptId));
if (!t) throw new Error("找不到这篇文字稿");
const rows = await db.select().from(schema.scenes)
.where(eq(schema.scenes.transcriptId, t.id)).orderBy(asc(schema.scenes.idx));
const notes = await annotateScenes(ctx, t.title, rows.map((r) => ({
heading: r.heading, timeLabel: r.timeLabel, body: r.body,
})));
for (const [i, r] of rows.entries()) {
const n = notes[i];
if (n) {
await db.update(schema.scenes)
.set({ feeling: n.feeling, question: n.question})
.where(eq(schema.scenes.id, r.id));
}
}
ctx.invalidateQueries();
return { ok: true};
},
}),

updateScene: defineAction({
description: "编辑某个场景的标题、感想、提问、笔记或星标。",
request: z.object({
id: z.number().int(),
heading: z.string().trim().max(60),
feeling: z.string().max(1000),
question: z.string().max(1000),
note: z.string().max(2000),
starred: z.boolean(),
}),
response: okShape,
async handler(ctx, args): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
await db.update(schema.scenes).set({
heading: args.heading, feeling: args.feeling, question: args.question,
note: args.note, starred: args.starred? 1: 0,
}).where(eq(schema.scenes.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

deleteTranscript: defineAction({
description: "删除一篇文字稿及其全部场景。",
request: z.object({ id: z.number().int()}),
response: okShape,
async handler(ctx, args): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
await db.delete(schema.scenes).where(eq(schema.scenes.transcriptId, args.id));
await db.delete(schema.transcripts).where(eq(schema.transcripts.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

saveMember: defineAction({
description: "新增或编辑一位家族成员（id 为空时新增）。",
request: z.object({
id: z.number().int().nullable().default(null),
name: z.string().trim().min(1, "请填写姓名").max(30),
relation: z.string().trim().max(20).default(""),
birthYear: z.number().int().min(1800).max(2100).nullable().default(null),
parentId: z.number().int().nullable().default(null),
partnerName: z.string().trim().max(30).default(""),
note: z.string().max(500).default(""),
}),
response: z.object({ id: z.number()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const values = {
name: args.name, relation: args.relation, birthYear: args.birthYear,
parentId: args.parentId === args.id? null: args.parentId,
partnerName: args.partnerName, note: args.note,
};
if (args.id) {
await db.update(schema.familyMembers).set(values)
.where(eq(schema.familyMembers.id, args.id));
ctx.invalidateQueries();
return { id: args.id};
}
const [row] = await db.insert(schema.familyMembers).values(values).returning();
if (!row) throw new Error("保存失败，请重试");
ctx.invalidateQueries();
return { id: row.id};
},
}),

deleteMember: defineAction({
description: "删除一位家族成员，其子女将变为无上级节点。",
request: z.object({ id: z.number().int()}),
response: okShape,
async handler(ctx, args): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
await db.update(schema.familyMembers).set({ parentId: null})
.where(eq(schema.familyMembers.parentId, args.id));
await db.delete(schema.familyMembers).where(eq(schema.familyMembers.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

savePersona: defineAction({
description: "新增或编辑一个论坛分身人格（id 为空时新增）。",
request: z.object({
id: z.number().int().nullable().default(null),
name: z.string().trim().min(1, "请填写分身名").max(20),
style: z.enum(["考据派", "杠精", "和事佬", "段子手", "数据派", "文艺派"]),
stance: z.string().trim().max(60).default(""),
catchphrase: z.string().trim().max(40).default(""),
color: z.string().max(20).default("#1e3a5f"),
}),
response: z.object({ id: z.number()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const values = {
name: args.name, style: args.style, stance: args.stance,
catchphrase: args.catchphrase, color: args.color,
};
if (args.id) {
await db.update(schema.personas).set(values).where(eq(schema.personas.id, args.id));
ctx.invalidateQueries();
return { id: args.id};
}
const [row] = await db.insert(schema.personas).values(values).returning();
if (!row) throw new Error("保存失败，请重试");
ctx.invalidateQueries();
return { id: row.id};
},
}),

deletePersona: defineAction({
description: "删除一个论坛分身（已发的帖子保留）。",
request: z.object({ id: z.number().int()}),
response: okShape,
async handler(ctx, args): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
await db.delete(schema.personas).where(eq(schema.personas.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

createThread: defineAction({
description: "开一个新帖，随机一位分身发主楼，其余分身跟帖一轮。",
request: z.object({
title: z.string().trim().min(1, "请填写帖子标题").max(80),
topic: z.string().trim().max(60).default(""),
}),
response: z.object({ id: z.number()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const personaRows = await db.select().from(schema.personas);
if (personaRows.length === 0) throw new Error("先创建至少一个分身再开帖");
const topic = args.topic || args.title;
const [th] = await db.insert(schema.threads)
.values({ title: args.title, topic}).returning();
if (!th) throw new Error("开帖失败，请重试");
const shuffled = [...personaRows].sort(() => Math.random() - 0.5);
const opener = shuffled[0];
if (opener) {
await db.insert(schema.posts).values({
threadId: th.id, personaId: opener.id, authorName: opener.name, kind: "opener",
body: `开个帖聊聊「${topic}」。我先抛个砖：这事没表面看起来那么简单。各位怎么看？`,
});
let prev = opener.name;
for (const p of shuffled.slice(1)) {
await db.insert(schema.posts).values({
threadId: th.id, personaId: p.id, authorName: p.name, kind: "reply",
body: personaLine(p, topic, prev),
});
prev = p.name;
}
}
ctx.invalidateQueries();
return { id: th.id};
},
}),

autoReply: defineAction({
description: "让全部（或指定）分身在帖子里互回一轮，本地模板生成。",
request: z.object({
threadId: z.number().int(),
personaId: z.number().int().nullable().default(null),
}),
response: z.object({ added: z.number()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const [th] = await db.select().from(schema.threads)
.where(eq(schema.threads.id, args.threadId));
if (!th) throw new Error("找不到这个帖子");
const personaRows = await db.select().from(schema.personas);
const actors = args.personaId
? personaRows.filter((p) => p.id === args.personaId)
: [...personaRows].sort(() => Math.random() - 0.5);
if (actors.length === 0) throw new Error("没有可发言的分身");
const existing = await db.select().from(schema.posts)
.where(eq(schema.posts.threadId, th.id)).orderBy(desc(schema.posts.id)).limit(1);
let prev = existing[0]?.authorName?? "楼主";
for (const p of actors) {
await db.insert(schema.posts).values({
threadId: th.id, personaId: p.id, authorName: p.name, kind: "reply",
body: personaLine(p, th.topic || th.title, prev),
});
prev = p.name;
}
ctx.invalidateQueries();
return { added: actors.length};
},
}),

userPost: defineAction({
description: "以本人身份在帖子里插一句话。",
request: z.object({
threadId: z.number().int(),
body: z.string().trim().min(1, "写点什么再发").max(500),
}),
response: okShape,
async handler(ctx, args): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
const [prof] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
await db.insert(schema.posts).values({
threadId: args.threadId, personaId: null,
authorName: prof?.nickname || "我", body: args.body, kind: "user",
});
ctx.invalidateQueries();
return { ok: true};
},
}),

deleteThread: defineAction({
description: "删除一个帖子及其全部回复。",
request: z.object({ id: z.number().int()}),
response: okShape,
async handler(ctx, args): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
await db.delete(schema.posts).where(eq(schema.posts.threadId, args.id));
await db.delete(schema.threads).where(eq(schema.threads.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

saveDlog: defineAction({
description: "收藏一组离散对数探索参数（质数 p 与底数 g）。",
request: z.object({
p: z.number().int().min(3).max(100000000),
g: z.number().int().min(1).max(100000000),
label: z.string().trim().max(60).default(""),
}),
response: z.object({ id: z.number()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const [row] = await db.insert(schema.dlogSaves)
.values({ p: args.p, g: args.g, label: args.label}).returning();
if (!row) throw new Error("保存失败，请重试");
ctx.invalidateQueries();
return { id: row.id};
},
}),

deleteDlog: defineAction({
description: "删除一条离散对数收藏。",
request: z.object({ id: z.number().int()}),
response: okShape,
async handler(ctx, args): Promise<z.infer<typeof okShape>> {
const db = ctx.db<typeof schema>();
await db.delete(schema.dlogSaves).where(eq(schema.dlogSaves.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),
} satisfies ActionsModule;

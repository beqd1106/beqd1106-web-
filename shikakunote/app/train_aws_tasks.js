// AWS（SAA）操作トレーニングのお題と採点（画面とは別にしておく）
// 状態はすべてブラウザ内の擬似データ。実在のAWSのAPIは呼ばない。
// 採点の正誤は、AWSで実際にそうなる事実にもとづく（料金・上限値などの具体的な数値は書かない）。

export const TOKYO = "ap-northeast-1";
export const REGIONS = [
  ["ap-northeast-1", "アジアパシフィック（東京）"],
  ["ap-northeast-3", "アジアパシフィック（大阪）"],
  ["us-east-1", "米国東部（バージニア北部）"],
];
export const AZS = { "ap-northeast-1": ["ap-northeast-1a", "ap-northeast-1c", "ap-northeast-1d"], "ap-northeast-3": ["ap-northeast-3a", "ap-northeast-3b", "ap-northeast-3c"], "us-east-1": ["us-east-1a", "us-east-1b", "us-east-1c"] };

/* ---------- CIDR ---------- */
export function parseCidr(s) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(String(s || "").trim());
  if (!m) return null;
  const o = m.slice(1, 5).map(Number), n = +m[5];
  if (o.some((x) => x > 255) || n > 32) return null;
  const ip = ((o[0] << 24) >>> 0) + (o[1] << 16) + (o[2] << 8) + o[3];
  const mask = n === 0 ? 0 : (0xffffffff << (32 - n)) >>> 0;
  return { ip: ip >>> 0, n, base: (ip & mask) >>> 0, mask, aligned: ((ip & mask) >>> 0) === ip >>> 0 };
}
export function cidrContains(outer, inner) {
  const a = parseCidr(outer), b = parseCidr(inner);
  return !!a && !!b && b.n >= a.n && ((b.base & a.mask) >>> 0) === a.base;
}
export function cidrOverlap(x, y) {
  const a = parseCidr(x), b = parseCidr(y); if (!a || !b) return false;
  const n = Math.min(a.n, b.n), m = n === 0 ? 0 : (0xffffffff << (32 - n)) >>> 0;
  return ((a.base & m) >>> 0) === ((b.base & m) >>> 0);
}

/* ---------- 状態 ---------- */
export function emptyState() {
  return {
    region: TOKYO,
    iam: { roles: [] },
    vpc: { vpcs: [], subnets: [], igws: [], rtbs: [], nats: [], eips: [], sgs: [], endpoints: [] },
    s3: { buckets: [] },
    ec2: { lts: [], instances: [], tgs: [], lbs: [], asgs: [], snaps: [] },
    rds: { dbs: [], groups: [] },
    sns: { topics: [], subs: [] },
    cw: { alarms: [] },
    lambda: { fns: [] },
    apigw: { apis: [] },
    ddb: { tables: [] },
    sqs: { queues: [] },
    kms: { keys: [] },
    backup: { vaults: [], plans: [] },
    efs: { fs: [] },
    r53: { zones: [], hcs: [] },
    cf: { dists: [] },
    orgs: { accts: [], ous: [], scps: [] },
    budgets: [],
    touched: false,
  };
}
// 前の版で保存された状態に、あとから増えたサービスの入れ物を足す
export function fixState(S) {
  const E = emptyState();
  for (const k of Object.keys(E)) {
    if (!(k in S)) S[k] = E[k];
    else if (E[k] && typeof E[k] === "object" && !Array.isArray(E[k])) for (const kk of Object.keys(E[k])) if (!(kk in S[k])) S[k][kk] = E[k][kk];
  }
  return S;
}
const hex = () => Math.random().toString(16).slice(2, 10).padEnd(8, "0");
export const newId = (p) => `${p}-${hex()}`;

// VPCを作ると、メインルートテーブル（local だけ）と default セキュリティグループが一緒にできる（AWSと同じ）
export function addVpc(S, { id, name, cidr, r = TOKYO }) {
  const v = { id: id || newId("vpc"), name, cidr, r };
  S.vpc.vpcs.push(v);
  S.vpc.rtbs.push({ id: newId("rtb"), name: "", vpc: v.id, main: true, routes: [{ dest: cidr, target: "local" }], assoc: [], r });
  S.vpc.sgs.push({ id: newId("sg"), name: "default", desc: "default VPC security group", vpc: v.id, inb: [{ type: "すべてのトラフィック", port: "すべて", src: { kind: "sg", v: "self" } }], outb: [{ type: "すべてのトラフィック", port: "すべて", src: { kind: "any" } }], r });
  return v;
}
const sub = (S, vpc, name, az, cidr) => { const s = { id: newId("subnet"), name, vpc: vpc.id, az, cidr, r: vpc.r }; S.vpc.subnets.push(s); return s; };

/* ---------- 判定の道具（採点と画面の両方で使う） ---------- */
export const byName = (list, name) => list.find((x) => (x.name || "").trim().toLowerCase() === name);
export const inRegion = (S, list) => list.filter((x) => !x.r || x.r === TOKYO);
export function mainRtb(S, vpcId) { return S.vpc.rtbs.find((t) => t.vpc === vpcId && t.main); }
export function effRtb(S, subnet) {
  if (!subnet) return null;
  return S.vpc.rtbs.find((t) => t.assoc.includes(subnet.id)) || mainRtb(S, subnet.vpc);
}
export function defaultRoute(rt) { return rt?.routes.find((x) => x.dest.trim() === "0.0.0.0/0"); }
export function isPublicSubnet(S, subnet) {
  const r = defaultRoute(effRtb(S, subnet));
  if (!r || !r.target.startsWith("igw-")) return false;
  const g = S.vpc.igws.find((x) => x.id === r.target);
  return !!g && g.vpc === subnet.vpc;
}
export const ruleCidr = (src) => src.kind === "any" ? "0.0.0.0/0" : src.kind === "myip" ? "203.0.113.10/32" : src.kind === "cidr" ? String(src.v || "").trim() : "";
const KEY_RE = /AKIA|ASIA[A-Z0-9-]|aws_access_key_id|aws_secret_access_key|AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY/i;
export const hasKey = (s) => KEY_RE.test(String(s || ""));

/* ---------- 追加分の判定の道具（画面とお題の両方で使う） ---------- */
const portHit = (r, port) => r.port === String(port) || r.port === "すべて";
export const allowsFromAny = (sg, port) => !!sg && sg.inb.some((r) => portHit(r, port) && ruleCidr(r.src) === "0.0.0.0/0");
export const allowsFromSg = (sg, port, from) => !!sg && !!from && sg.inb.some((r) => portHit(r, port) && r.src.kind === "sg" && r.src.v === from.id);
export const GET_OK = (p) => p.act === "s3:GetObject" || p.act === "s3:*";
// プライベートサブネットの 0.0.0.0/0 が、パブリックサブネットにある NAT ゲートウェイ（Elastic IP つき）を向いているか
export function natOk(S, subnetId) {
  const s = S.vpc.subnets.find((x) => x.id === subnetId); if (!s) return false;
  const d = defaultRoute(effRtb(S, s)); if (!d) return false;
  const n = S.vpc.nats.find((x) => x.id === d.target); if (!n || n.type !== "public" || !n.eip) return false;
  const ns = S.vpc.subnets.find((x) => x.id === n.subnet); return !!ns && isPublicSubnet(S, ns);
}
export const fnNetOk = (S, fn) => fn.subnets.every((id) => natOk(S, id));
export function fnLog(S, fn) {
  if (!fn.ext) return "（ログはまだありません）";
  const t = `${Number(fn.timeout)}.00`;
  if (!fnNetOk(S, fn) || Number(fn.timeout) < fn.ext) return `START RequestId: 8c1f-example\nTask timed out after ${t} seconds\nEND RequestId: 8c1f-example`;
  return `START RequestId: 8c1f-example\n外部 API の応答を受け取りました（約 ${fn.ext} 秒）。正常に終了しました。\nEND RequestId: 8c1f-example`;
}
// ALB のターゲットの状態（ヘルスチェックのパスと、セキュリティグループの許可の両方で決まる）
export function tgTargets(S, tg) {
  const albSgs = S.ec2.lbs.filter((l) => l.listeners.some((x) => x.tg === tg.name)).map((l) => S.vpc.sgs.find((g) => g.id === l.sg)).filter(Boolean);
  return (tg.targets || []).map((id) => {
    const i = S.ec2.instances.find((x) => x.id === id); if (!i) return { id, state: "unused", reason: "インスタンスがありません" };
    const sg = S.vpc.sgs.find((g) => g.id === i.sg);
    const reach = !!sg && (albSgs.some((a) => allowsFromSg(sg, tg.port, a)) || allowsFromAny(sg, tg.port));
    if (!reach) return { id, name: i.name, state: "unhealthy", reason: "Request timed out" };
    if (tg.appPath && tg.hc !== tg.appPath) return { id, name: i.name, state: "unhealthy", reason: "Health checks failed with these codes: [404]" };
    return { id, name: i.name, state: "healthy", reason: "" };
  });
}
// CloudFront → S3 の応答（OAC とバケットポリシー、公開の有無で決まる）
export function cfStatus(S, d) {
  const b = S.s3.buckets.find((x) => x.name === d.origin); if (!b) return { ok: false, code: "404（オリジンのバケットがありません）" };
  const pol = b.policy || [];
  const denied = pol.some((p) => p.eff === "Deny" && (p.pr === "*" || p.pr === `cf:${d.id}`) && GET_OK(p));
  const oacOk = d.oac === "oac" && !denied && pol.some((p) => p.eff === "Allow" && p.pr === `cf:${d.id}` && GET_OK(p));
  const pubOk = !b.bpa && pol.some((p) => p.eff === "Allow" && p.pr === "*" && GET_OK(p));
  return oacOk || pubOk ? { ok: true, code: "200 OK" } : { ok: false, code: "403 Forbidden（AccessDenied）" };
}
export const backupTargets = (S, plan) => (plan.assign ? S.ec2.instances.filter((i) => (i.tags || {})[plan.assign.k] === plan.assign.v) : []);

/* ---------- 下準備（前のお題までにできている、という想定のリソース） ---------- */
function baseNet(S, { twoAz = false, nat = false } = {}) {
  const v = addVpc(S, { id: "vpc-0a1b2c3d", name: "app-vpc", cidr: "10.0.0.0/16" });
  const pa = sub(S, v, "public-a", "ap-northeast-1a", "10.0.1.0/24");
  const pr = sub(S, v, "private-a", "ap-northeast-1a", "10.0.2.0/24");
  let pc, prc;
  if (twoAz) { pc = sub(S, v, "public-c", "ap-northeast-1c", "10.0.3.0/24"); prc = sub(S, v, "private-c", "ap-northeast-1c", "10.0.4.0/24"); }
  const igw = { id: "igw-0f1e2d3c", name: "app-igw", vpc: v.id, r: TOKYO }; S.vpc.igws.push(igw);
  S.vpc.rtbs.push({ id: "rtb-0aa11bb2", name: "public-rt", vpc: v.id, main: false, routes: [{ dest: v.cidr, target: "local" }, { dest: "0.0.0.0/0", target: igw.id }], assoc: [pa.id, ...(pc ? [pc.id] : [])], r: TOKYO });
  if (nat) {
    const eip = { id: "eipalloc-0c0ffee1", ip: "198.51.100.24", r: TOKYO }; S.vpc.eips.push(eip);
    const n = { id: "nat-0abc1234", name: "app-nat", subnet: pa.id, vpc: v.id, type: "public", eip: eip.id, r: TOKYO }; S.vpc.nats.push(n);
    S.vpc.rtbs.push({ id: "rtb-0cc33dd4", name: "private-rt", vpc: v.id, main: false, routes: [{ dest: v.cidr, target: "local" }, { dest: "0.0.0.0/0", target: n.id }], assoc: [pr.id, ...(prc ? [prc.id] : [])], r: TOKYO });
  }
  return { v, pa, pr, pc, prc, igw };
}
const sgRule = (type, port, src) => ({ type, port, src });
function seedRole(S) { S.iam.roles.push({ name: "ec2-s3-readonly", trust: { kind: "service", svc: "EC2" }, policies: ["AmazonS3ReadOnlyAccess"], desc: "EC2からS3を読むためのロール" }); }

/* ---------- 画面の光らせ先を作る小道具 ---------- */
// フォームの欄 → 作成ボタン → 左メニューのページ → お気に入りバーのサービス、の順で「今見えているもの」を光らせる
const T = {
  form: (form, field, create, page, svc) => [`[data-form="${form}"] [data-f="${field}"]`, `[data-create="${create}"]`, `[data-page="${page}"]`, `[data-svc="${svc}"]`],
  act: (form, field, act, rowId, page, svc) => [`[data-form="${form}"] [data-f="${field}"]`, `[data-do="${act}"][data-for="${rowId}"]`, `.aw-row[data-id="${rowId}"]`, `[data-page="${page}"]`, `[data-svc="${svc}"]`],
};

/* ---------- 追加分のお題用の小道具 ---------- */
const C = (ok, label, lesson, hint, learn, target) => ({ ok: !!ok, label, hint, lesson, learn, target: target || [] });
const sgAdd = (S, id, name, vpc, inb) => { const g = { id, name, desc: name, vpc, inb, outb: [sgRule("すべてのトラフィック", "すべて", { kind: "any" })], r: TOKYO }; S.vpc.sgs.push(g); return g; };
const addInst = (S, o) => { const i = { id: o.id, name: o.name, lt: "", ami: "Amazon Linux 2023 AMI", type: "t3.small", profile: o.profile || "", ud: "", subnet: o.subnet || "", sg: o.sg || "", pub: o.pub || "", tags: o.tags || {}, r: TOKYO }; S.ec2.instances.push(i); return i; };
const addBucket = (S, name, o = {}) => { const b = { name, r: o.r || TOKYO, bpa: o.bpa !== false, ver: !!o.ver, enc: o.enc || "SSE-S3", kms: "aws/s3", rules: [], policy: o.policy || [], repl: null }; S.s3.buckets.push(b); return b; };
const addRole = (S, name, trust, policies, desc = "") => S.iam.roles.push({ name, trust, policies, desc });
const sqsArn = (name) => `arn:aws:sqs:${TOKYO}:123456789012:${name}`;
const addQueue = (S, name, o = {}) => { const q = { name, type: o.type || "standard", vt: o.vt || "30", wait: o.wait || "0", dlq: o.dlq || "", maxr: o.maxr || "", arn: sqsArn(name), allow: [], r: TOKYO }; S.sqs.queues.push(q); return q; };
const BROAD_POL = ["AdministratorAccess", "PowerUserAccess", "AmazonS3FullAccess", "AmazonEC2FullAccess", "AmazonDynamoDBFullAccess"];
const openAny = (sg) => !!sg && sg.inb.some((r) => ruleCidr(r.src) === "0.0.0.0/0");
const cfOf = (S, id) => S.cf.dists.find((d) => d.id === id);

/* ---------- お題 ---------- */
export const TASKS = [
  /* 1 ---------------------------------------------------------------- */
  {
    id: "a1", cat: "IAM", level: "入門", type: "build",
    practice: "新しいサーバーやLambdaを作るたびに、まず「このアプリが何をするか」から必要な権限だけのロールを作ります。キーを配らないのが現場の基本です。",
    points: ["EC2・Lambda にはアクセスキーではなくロールを付ける", "最小特権：必要な操作だけを許可する", "信頼ポリシー（だれが引き受けるか）と許可ポリシー（何ができるか）は別物"],
    svc: ["iam"], app: "IAM", title: "EC2用のロールを作る",
    goal: "EC2 上のアプリが S3 のファイルを読めるように、EC2 用の IAM ロールを作り、S3 読み取り専用のポリシーだけを付けます。",
    req: ["信頼されたエンティティ：AWS のサービス → ユースケース EC2", "許可ポリシー：AmazonS3ReadOnlyAccess だけ（読み取りだけ・最小特権）", "ロール名：ec2-s3-readonly"],
    steps: ["お気に入りバーの「IAM」→ 左メニュー「ロール」→「ロールを作成」", "ステップ1：AWS のサービス、ユースケース EC2", "ステップ2：AmazonS3ReadOnlyAccess にチェック", "ステップ3：ロール名を入れて「ロールを作成」", "上の「採点する」を押す"],
    note: "EC2 用のロールをコンソールで作ると、同じ名前のインスタンスプロファイルも自動でできます。EC2 にはこのインスタンスプロファイルを通してロールを付けます。",
    lessons: ["l-sc1"],
    seed: () => emptyState(),
    checks: (S) => {
      const r = byName(S.iam.roles, "ec2-s3-readonly");
      const BROAD = ["AdministratorAccess", "PowerUserAccess", "AmazonS3FullAccess", "AmazonEC2FullAccess"];
      return [
        { ok: !!r, label: "ロール ec2-s3-readonly がある", hint: "ロール名が要件と違うか、まだ作っていません。", lesson: "l-sc1", target: T.form("iam-role", "trust", "iam:roles", "iam:roles", "iam"), learn: "IAM の左メニュー「ロール」を開き、右上の「ロールを作成」を押します。ロールは、人ではなくAWSのサービスなどが一時的に権限を借りるためのものです。" },
        { ok: r?.trust.kind === "service" && r.trust.svc === "EC2", label: "信頼されたエンティティが EC2（AWS のサービス）", hint: "信頼ポリシーで EC2 を信頼していないと、EC2 はこのロールを引き受けられず（AssumeRole できず）、権限を使えません。", lesson: "l-sc1", target: [`[data-form="iam-role"] [data-f="svc"]`, `[data-form="iam-role"] [data-f="trust"]`, ...T.form("iam-role", "trust", "iam:roles", "iam:roles", "iam").slice(1)], learn: "ステップ1で「AWS のサービス」を選び、ユースケースで EC2 を選びます。これが「誰がこのロールを使えるか（信頼ポリシー）」になります。" },
        { ok: !!r?.policies.includes("AmazonS3ReadOnlyAccess"), label: "AmazonS3ReadOnlyAccess が付いている", hint: "S3 を読む権限が付いていません。ステップ2で AmazonS3ReadOnlyAccess にチェックします。", lesson: "l-sc1", target: T.form("iam-role", "pol", "iam:roles", "iam:roles", "iam"), learn: "ステップ2「許可を追加」で、一覧から AmazonS3ReadOnlyAccess にチェックします。検索欄に S3 と入れると見つけやすくなります。" },
        { ok: !!r && !r.policies.some((p) => BROAD.includes(p)), label: "読み取り以上の強い権限を付けていない（最小特権）", hint: "要件は「読むだけ」。書き込み・削除や管理者の権限まで付けると、アプリが乗っ取られたときの被害が大きくなります。必要な権限だけにします（最小特権）。作り直すには、ロールを選んで「削除」→ もう一度作成します。", lesson: "l-sc1", target: [`[data-form="iam-role"] [data-f="pol"]`, `[data-do="delete"][data-for="${r?.name}"]`, `.aw-row[data-id="${r?.name}"]`, `[data-page="iam:roles"]`], learn: "付けるのは AmazonS3ReadOnlyAccess だけにします。" },
      ];
    },
  },
  /* 2 ---------------------------------------------------------------- */
  {
    id: "a2", cat: "ネットワーク", level: "入門", type: "build",
    practice: "新しいシステムでは、まず公開するもの（ALB など）と隠すもの（アプリ・DB）を分けたサブネット設計から始めます。",
    points: ["パブリック/プライベートを決めるのはルートテーブルの 0.0.0.0/0 → IGW", "関連付けのないサブネットにはメインルートテーブルが効く", "IGW は VPC にアタッチして初めて使える"],
    svc: ["vpc"], app: "VPC", title: "パブリック/プライベートの2層VPC",
    goal: "Webサーバー用のパブリックサブネットと、DB用のプライベートサブネットを持つ VPC を、東京リージョンに作ります。",
    req: ["VPC：名前 app-vpc、IPv4 CIDR 10.0.0.0/16", "サブネット public-a：ap-northeast-1a、10.0.1.0/24", "サブネット private-a：ap-northeast-1a、10.0.2.0/24", "インターネットゲートウェイを作り、app-vpc にアタッチ", "ルートテーブル public-rt：0.0.0.0/0 → インターネットゲートウェイ、public-a を関連付け", "private-a はインターネットへの直接の経路を持たない（メインルートテーブルのまま）"],
    steps: ["VPC →「VPC を作成」（VPC のみ）", "サブネット →「サブネットを作成」で2つ", "インターネットゲートウェイ → 作成 → 選んで「VPC にアタッチ」", "ルートテーブル →「ルートテーブルを作成」→ 選んで「ルートを編集」「サブネットの関連付けを編集」", "上の「採点する」を押す"],
    note: "サブネットが「パブリック」か「プライベート」かは、名前ではなく、関連付いたルートテーブルに 0.0.0.0/0 → インターネットゲートウェイ の経路があるかで決まります。",
    lessons: ["l-sc3"],
    seed: () => emptyState(),
    checks: (S) => {
      const v = inRegion(S, S.vpc.vpcs).find((x) => x.cidr.trim() === "10.0.0.0/16");
      const subs = v ? S.vpc.subnets.filter((s) => s.vpc === v.id) : [];
      const pa = byName(subs, "public-a"), pr = byName(subs, "private-a");
      const igw = v && S.vpc.igws.find((g) => g.vpc === v.id);
      const anyIgw = S.vpc.igws[0];
      const rtIgw = v && S.vpc.rtbs.find((t) => t.vpc === v.id && !t.main && defaultRoute(t)?.target.startsWith("igw-"));
      const custom = v && S.vpc.rtbs.find((t) => t.vpc === v.id && !t.main);
      return [
        { ok: !!v, label: "東京リージョンに VPC（10.0.0.0/16）がある", hint: "IPv4 CIDR が要件と違うか、ほかのリージョンに作っています。画面右上のリージョンが「アジアパシフィック（東京）」か確かめます。", lesson: "l-sc3", target: T.form("vpc-create", "cidr", "vpc:vpcs", "vpc:vpcs", "vpc"), learn: "VPC の左メニュー「お使いの VPC」→「VPC を作成」。名前タグ app-vpc、IPv4 CIDR 10.0.0.0/16。VPC は自分専用の区切られたネットワークです。" },
        { ok: !!pa && pa.az === "ap-northeast-1a" && pa.cidr.trim() === "10.0.1.0/24", label: "サブネット public-a（1a・10.0.1.0/24）が app-vpc にある", hint: "名前・AZ・CIDR のどれかが要件と違います。違うときは削除して作り直します。", lesson: "l-sc3", target: T.form("subnet-create", "vpc", "vpc:subnets", "vpc:subnets", "vpc"), learn: "左メニュー「サブネット」→「サブネットを作成」。VPC に app-vpc を選び、名前 public-a、AZ ap-northeast-1a、CIDR 10.0.1.0/24。" },
        { ok: !!pr && pr.az === "ap-northeast-1a" && pr.cidr.trim() === "10.0.2.0/24", label: "サブネット private-a（1a・10.0.2.0/24）が app-vpc にある", hint: "名前・AZ・CIDR のどれかが要件と違います。", lesson: "l-sc3", target: T.form("subnet-create", "vpc", "vpc:subnets", "vpc:subnets", "vpc"), learn: "同じように「サブネットを作成」で、名前 private-a、AZ ap-northeast-1a、CIDR 10.0.2.0/24 を作ります。" },
        { ok: !!igw, label: "インターネットゲートウェイが app-vpc にアタッチされている", hint: "インターネットゲートウェイは作っただけ（Detached）では使えません。VPC にアタッチして初めて、その VPC とインターネットの出入口になります。", lesson: "l-sc3", target: anyIgw ? T.act("igw-attach", "vpc", "igw-attach", anyIgw.id, "vpc:igws", "vpc") : T.form("igw-create", "name", "vpc:igws", "vpc:igws", "vpc"), learn: anyIgw ? "インターネットゲートウェイの一覧で行を選び、下の「VPC にアタッチ」を押して app-vpc を選びます。" : "左メニュー「インターネットゲートウェイ」→「インターネットゲートウェイの作成」。作ったら選んで「VPC にアタッチ」します。" },
        { ok: !!pa && isPublicSubnet(S, pa), label: "public-a のルートテーブルに 0.0.0.0/0 → インターネットゲートウェイ", hint: "サブネットをパブリックにするのは名前ではなく経路です。0.0.0.0/0（すべての宛先）をインターネットゲートウェイへ向けたルートテーブルを、public-a に関連付けます。", lesson: "l-sc3",
          target: !custom ? T.form("rtb-create", "vpc", "vpc:rtbs", "vpc:rtbs", "vpc") : !rtIgw ? T.act("rtb-routes", "routes", "rtb-routes", custom.id, "vpc:rtbs", "vpc") : T.act("rtb-assoc", "assoc", "rtb-assoc", rtIgw.id, "vpc:rtbs", "vpc"),
          learn: !custom ? "左メニュー「ルートテーブル」→「ルートテーブルを作成」。名前 public-rt、VPC app-vpc。" : !rtIgw ? "public-rt を選び、下の「ルートを編集」→「ルートを追加」で 送信先 0.0.0.0/0、ターゲットにインターネットゲートウェイを選びます。" : "public-rt を選び、下の「サブネットの関連付けを編集」で public-a にチェックします。" },
        { ok: !!pr && !isPublicSubnet(S, pr), label: "private-a はインターネットゲートウェイへの経路を持たない", hint: "private-a に関連付いたルートテーブル（何も関連付けなければメインルートテーブル）に 0.0.0.0/0 → インターネットゲートウェイ があると、private-a もパブリックになります。メインには足さず、public-rt にだけ足します。", lesson: "l-sc3", target: v ? T.act("rtb-routes", "routes", "rtb-routes", effRtb(S, pr)?.id, "vpc:rtbs", "vpc") : [], learn: "private-a に効いているルートテーブルから、0.0.0.0/0 → インターネットゲートウェイ の行を消します。" },
      ];
    },
  },
  /* 3 ---------------------------------------------------------------- */
  {
    id: "a3", cat: "ネットワーク", level: "実務", type: "fix",
    practice: "「プライベートのサーバーから更新が取れない」は現場でよくある問い合わせです。NAT の置き場所と、使う側のルートテーブルを順に確かめます。",
    points: ["NAT ゲートウェイはパブリックサブネットに置く", "経路 0.0.0.0/0 → NAT はプライベートサブネット側のルートテーブルに入れる", "NAT は内から外への通信だけ。外から中へは入れない"],
    svc: ["vpc"], app: "VPC", title: "更新が取れない：NATを直す",
    symptom: "private-a のサーバーで「dnf update」を実行すると、タイムアウトして失敗します。前任者は「NATゲートウェイは作って、ルートも入れた」と言っています。",
    goal: "プライベートサブネット private-a のサーバーが、外から入られないまま、OSの更新などでインターネットへ出られるように、今の設定の誤りを見つけて直します。",
    req: ["private-a のサーバーがインターネットへ出られる（NATゲートウェイ経由）", "NATゲートウェイ：接続タイプ パブリック、Elastic IP つき", "private-a には、インターネットゲートウェイへの直接の経路を入れない（外から入れないまま）"],
    steps: ["まず調べる：NATゲートウェイの一覧で、どのサブネットに置かれているかを見る", "そのサブネットがパブリックか（ルートテーブルに 0.0.0.0/0 → IGW があるか）をルートテーブルで確かめる", "置き場所は後から変えられないので、正しいサブネットに作り直す（古いものは削除）", "private-a に効いているルートテーブルの 0.0.0.0/0 を新しい NAT に向け直す（消したNATを向いた経路は「ブラックホール」になる）", "上の「採点する」を押す"],
    note: "app-vpc・public-a・private-a・インターネットゲートウェイ・public-rt はそのまま使えます。NATゲートウェイは時間と処理したデータ量で料金がかかるので、費用の考え方は l-co4 で確かめます。",
    lessons: ["l-sc3", "l-co4"],
    // 「直す」型：最初から誤った設定（NATがプライベートサブネットにある）を用意する
    seed: () => {
      const S = emptyState(); const { v, pr } = baseNet(S);
      const eip = { id: "eipalloc-0bad0001", ip: "198.51.100.77", r: TOKYO }; S.vpc.eips.push(eip);
      S.vpc.nats.push({ id: "nat-0bad1234", name: "app-nat", subnet: pr.id, vpc: v.id, type: "public", eip: eip.id, r: TOKYO });
      mainRtb(S, v.id).routes.push({ dest: "0.0.0.0/0", target: "nat-0bad1234" });
      return S;
    },
    checks: (S) => {
      const v = S.vpc.vpcs.find((x) => x.name === "app-vpc");
      const pr = byName(S.vpc.subnets, "private-a");
      const nats = inRegion(S, S.vpc.nats).filter((x) => x.vpc === v?.id);
      const n = nats.find((x) => isPublicSubnet(S, S.vpc.subnets.find((s) => s.id === x.subnet))) || nats[0];
      const ns = n && S.vpc.subnets.find((s) => s.id === n.subnet);
      const rt = effRtb(S, pr);
      return [
        { ok: !!n, label: "app-vpc に NATゲートウェイがある", hint: "まだ NATゲートウェイがありません。", lesson: "l-sc3", target: T.form("nat-create", "subnet", "vpc:nats", "vpc:nats", "vpc"), learn: "左メニュー「NATゲートウェイ」→「NATゲートウェイを作成」。NATは、中から外への通信だけを代わりに出してくれる出口です。" },
        { ok: n?.type === "public" && !!n.eip, label: "接続タイプがパブリックで、Elastic IP が付いている", hint: "インターネットへ出すNATゲートウェイは「パブリック」で、固定のグローバルIP（Elastic IP）が必要です。「プライベート」は、ほかのVPCやオンプレミスへ出すためのもので、インターネットには出られません。", lesson: "l-sc3", target: T.form("nat-create", "eip", "vpc:nats", "vpc:nats", "vpc"), learn: "作成画面の接続タイプを「パブリック」にして、「Elastic IP を割り当て」を押します。" },
        { ok: !!ns && isPublicSubnet(S, ns), label: "NATゲートウェイがパブリックサブネットにある", hint: "NATゲートウェイはパブリックサブネットに置きます。プライベートサブネットに置くと、NAT自身がインターネットゲートウェイへの経路を持たないため、外に出られません。置き場所は後から変えられないので、削除して作り直します。", lesson: "l-sc3", target: n && !(ns && isPublicSubnet(S, ns)) ? [`[data-do="delete"][data-for="${n.id}"]`, `.aw-row[data-id="${n.id}"]`, `[data-page="vpc:nats"]`] : T.form("nat-create", "subnet", "vpc:nats", "vpc:nats", "vpc"), learn: "サブネットには、0.0.0.0/0 → インターネットゲートウェイ の経路を持つ public-a を選びます。" },
        { ok: !!ns && isPublicSubnet(S, ns) && defaultRoute(rt)?.target === n.id, label: "private-a の経路 0.0.0.0/0 がパブリックサブネットの NATゲートウェイを向いている", hint: "経路は、NATを使う側（private-a）に効いているルートテーブルに入れ、ターゲットはパブリックサブネットに置いた NAT にします。private-a は何も関連付けていないので、メインルートテーブルが効いています。消した NAT を向いたままの経路は「ブラックホール」になり、通信できません。", lesson: "l-sc3", target: T.act("rtb-routes", "routes", "rtb-routes", rt?.id, "vpc:rtbs", "vpc"), learn: "ルートテーブルで「メイン：はい」の行（private-a に効いているもの）を選び、「ルートを編集」で 0.0.0.0/0 のターゲットを、public-a に作った NATゲートウェイにします。" },
        { ok: !!pr && !isPublicSubnet(S, pr), label: "private-a にインターネットゲートウェイへの直接の経路がない", hint: "private-a の 0.0.0.0/0 をインターネットゲートウェイに向けると、プライベートではなくなり、外から入れる状態になりえます。", lesson: "l-sc3", target: T.act("rtb-routes", "routes", "rtb-routes", rt?.id, "vpc:rtbs", "vpc"), learn: "private-a のルートテーブルでは、0.0.0.0/0 のターゲットを NATゲートウェイにします。" },
      ];
    },
  },
  /* 4 ---------------------------------------------------------------- */
  {
    id: "a4", cat: "ネットワーク", level: "実務", type: "build",
    practice: "Web→アプリ→DB の各段で、前の段のセキュリティグループだけを送信元にする「SGの参照」は、台数が増減しても設定を直さずに済む実務の定番です。",
    points: ["セキュリティグループはステートフル（戻りの通信は自動で許可）", "許可ルールだけで、拒否は書けない（拒否はネットワークACL）", "送信元に別のセキュリティグループを指定できる"],
    svc: ["vpc"], app: "VPC", title: "Web用とDB用のセキュリティグループ",
    goal: "Webサーバー用とDB用のセキュリティグループを作り、DBにはWebサーバーからだけつながるようにします。",
    req: ["web-sg（VPC：app-vpc）：インバウンドは HTTPS（443）を 0.0.0.0/0 から、だけ", "db-sg（VPC：app-vpc）：インバウンドは MYSQL/Aurora（3306）を web-sg から、だけ（IPアドレスではなくセキュリティグループを送信元にする）", "アウトバウンドルールは既定のまま"],
    steps: ["セキュリティグループ →「セキュリティグループを作成」で web-sg", "もう一度作成で db-sg（ソースの種類を「セキュリティグループ」にして web-sg を選ぶ）", "上の「採点する」を押す"],
    note: "セキュリティグループはステートフル：許可した通信の戻り（応答）は自動で通るので、戻りのためのルールは要りません。書けるのは許可のルールだけで、拒否のルールはありません（拒否が要るときはネットワークACL）。",
    lessons: ["l-sc3"],
    seed: () => { const S = emptyState(); baseNet(S); return S; },
    checks: (S) => {
      const v = S.vpc.vpcs.find((x) => x.name === "app-vpc");
      const web = byName(S.vpc.sgs, "web-sg"), db = byName(S.vpc.sgs, "db-sg");
      const anyOpen = (sg) => sg.inb.some((r) => ruleCidr(r.src) === "0.0.0.0/0");
      return [
        { ok: !!web && web.vpc === v?.id, label: "web-sg が app-vpc にある", hint: "セキュリティグループは VPC ごとに作ります。VPC が違うと、app-vpc のサーバーに付けられません。", lesson: "l-sc3", target: T.form("sg-create", "name", "vpc:sgs", "vpc:sgs", "vpc"), learn: "左メニュー「セキュリティグループ」→「セキュリティグループを作成」。名前 web-sg、VPC app-vpc。セキュリティグループは、サーバーごとの通信の許可リスト（ファイアウォール）です。" },
        { ok: !!web && web.inb.some((r) => r.port === "443" && ruleCidr(r.src) === "0.0.0.0/0"), label: "web-sg：HTTPS（443）を 0.0.0.0/0 から許可", hint: "Webサイトはだれでも見られるので、送信元は 0.0.0.0/0（Anywhere-IPv4）にします。", lesson: "l-sc3", target: web ? T.act("sg-inbound", "inb", "sg-inbound", web.id, "vpc:sgs", "vpc") : T.form("sg-create", "inb", "vpc:sgs", "vpc:sgs", "vpc"), learn: "インバウンドルールの「ルールを追加」→ タイプ HTTPS、ソース Anywhere-IPv4。" },
        { ok: !!web && web.inb.length > 0 && web.inb.every((r) => r.port === "443"), label: "web-sg：HTTPS 以外のインバウンドを開けていない", hint: "要件は HTTPS だけです。SSH（22）などを開けると攻撃の入口が増えます。サーバーの管理は Systems Manager Session Manager を使えば、SSHのポートを開けずにできます。", lesson: "l-sc3", target: web ? T.act("sg-inbound", "inb", "sg-inbound", web.id, "vpc:sgs", "vpc") : [], learn: "web-sg を選び「インバウンドルールを編集」で、HTTPS 以外の行を削除します。" },
        { ok: !!db && db.vpc === v?.id, label: "db-sg が app-vpc にある", hint: "db-sg がないか、VPC が違います。", lesson: "l-sc3", target: T.form("sg-create", "name", "vpc:sgs", "vpc:sgs", "vpc"), learn: "もう一度「セキュリティグループを作成」。名前 db-sg、VPC app-vpc。" },
        { ok: !!db && !!web && db.inb.some((r) => r.port === "3306" && r.src.kind === "sg" && r.src.v === web.id), label: "db-sg：3306 を web-sg から許可", hint: "送信元に IPアドレス（CIDR）を書くと、その範囲のすべてから入れてしまい、Webサーバーが増減するたびに直す必要もあります。送信元に web-sg を指定すると、web-sg が付いたものからだけ受けられます。", lesson: "l-sc3", target: db ? T.act("sg-inbound", "inb", "sg-inbound", db.id, "vpc:sgs", "vpc") : T.form("sg-create", "inb", "vpc:sgs", "vpc:sgs", "vpc"), learn: "インバウンドルールで タイプ MYSQL/Aurora、ソースの種類「セキュリティグループ」、web-sg を選びます。" },
        { ok: !!db && db.inb.length > 0 && !anyOpen(db) && db.inb.every((r) => r.port === "3306" && r.src.kind === "sg"), label: "db-sg：ほかの送信元・ポートを開けていない", hint: "DB はインターネットに公開しません。0.0.0.0/0 からの許可や、3306 以外のポートは消します。", lesson: "l-sc3", target: db ? T.act("sg-inbound", "inb", "sg-inbound", db.id, "vpc:sgs", "vpc") : [], learn: "db-sg のインバウンドは、web-sg からの 3306 の1行だけにします。" },
      ];
    },
  },
  /* 5 ---------------------------------------------------------------- */
  {
    id: "a5", cat: "ストレージ", level: "実務", type: "build",
    practice: "ログや請求書などの保管用バケットは、作るときに公開ブロック・暗号化・バージョニングを必ず決め、古いデータはライフサイクルで安いクラスへ流します。",
    points: ["ブロックパブリックアクセスで公開を防ぐ", "SSE-KMS は鍵の権限と利用記録を管理できる", "ライフサイクルで 標準 → 標準-IA → Glacier へ自動で移す"],
    svc: ["s3"], app: "S3", title: "守られたS3バケットとライフサイクル",
    goal: "社内のログを置く S3 バケットを、公開されず・KMS で暗号化され・消しても戻せる設定で作り、古いログを安いストレージクラスへ自動で移します。",
    req: ["バケット名：自分で決める（例：app-logs-2026-練習用なら app-logs-2026-xyz のように小文字・数字・ハイフン）、リージョン 東京", "ブロックパブリックアクセス：すべてブロック（ON）", "デフォルトの暗号化：SSE-KMS（キーは AWS マネージドキー aws/s3 でよい）", "バケットのバージョニング：有効", "ライフサイクルルール（すべてのオブジェクト）：作成から30日後に 標準-IA、90日後に Glacier Flexible Retrieval へ移動（日数はこの練習の入力値）"],
    steps: ["S3 →「バケットを作成」で、ブロックパブリックアクセス・バージョニング・暗号化を設定", "作ったバケットを選び「管理」の「ライフサイクルルールを作成」", "上の「採点する」を押す"],
    note: "SSE-S3 は S3 が鍵を管理、SSE-KMS は KMS の鍵を使うので、鍵の権限をキーポリシーで決めたり、鍵の利用を CloudTrail で記録したりできます。",
    lessons: ["l-sc5", "l-co2"],
    seed: () => emptyState(),
    checks: (S) => {
      const b = inRegion(S, S.s3.buckets)[0];
      const all = b?.rules.filter((r) => r.scope === "all") || [];
      const tr = all.flatMap((r) => r.trans);
      const t = (cls, d) => tr.some((x) => x.cls === cls && String(x.days).trim() === String(d));
      const bt = (form, field) => b ? [`[data-form="${form}"] [data-f="${field}"]`, `[data-do="${form}"]`, `.aw-row[data-id="${b.name}"]`, `[data-page="s3:buckets"]`, `[data-svc="s3"]`] : T.form("s3-create", field, "s3:buckets", "s3:buckets", "s3");
      return [
        { ok: !!b, label: "東京リージョンにバケットがある", hint: "バケットがないか、リージョンが東京ではありません。", lesson: "l-sc5", target: T.form("s3-create", "name", "s3:buckets", "s3:buckets", "s3"), learn: "S3 の「バケットを作成」を押します。バケット名は世界中で重ならない名前にします。" },
        { ok: !!b?.bpa, label: "ブロックパブリックアクセスがすべてON", hint: "公開しないデータなので、すべてブロックします。OFFにすると、バケットポリシーやACLの書き方しだいで、インターネットからだれでも読める状態になりえます。", lesson: "l-sc5", target: bt("s3-bpa", "bpa"), learn: "「パブリックアクセスをすべてブロック」にチェックが入ったままにします。" },
        { ok: b?.enc === "SSE-KMS", label: "デフォルトの暗号化が SSE-KMS", hint: "SSE-S3 は S3 が管理する鍵で、鍵の使用を細かく決めたり記録したりできません。要件の「KMS の鍵で暗号化」は SSE-KMS です。", lesson: "l-sc5", target: bt("s3-enc", "enc"), learn: "「デフォルトの暗号化」で「AWS Key Management Service キーを使用したサーバー側の暗号化（SSE-KMS）」を選びます。" },
        { ok: !!b?.ver, label: "バージョニングが有効", hint: "バージョニングが無効だと、上書き・削除した前のデータに戻せません。", lesson: "l-sc5", target: bt("s3-ver", "ver"), learn: "「バケットのバージョニング」を「有効にする」にします。" },
        { ok: t("STANDARD_IA", 30), label: "ライフサイクル：30日後に 標準-IA", hint: "現行バージョンの移行に「標準-IA、30日」の行がありません。ルールの範囲が「すべてのオブジェクト」かも確かめます。", lesson: "l-co2", target: bt("s3-lifecycle", "trans"), learn: "バケットを選び、下の「ライフサイクルルールを作成」。ルールの範囲「すべてのオブジェクトに適用」、「現行バージョンをストレージクラス間で移動」で 標準-IA・30日 を足します。標準-IA は、たまにしか読まないけれど、すぐ取り出したいデータ向けです。" },
        { ok: t("GLACIER", 90), label: "ライフサイクル：90日後に Glacier Flexible Retrieval", hint: "Glacier Instant Retrieval（ミリ秒で取り出せる）や Deep Archive（取り出しにいちばん時間がかかる）とは別のクラスです。要件は Glacier Flexible Retrieval。", lesson: "l-co2", target: bt("s3-lifecycle", "trans"), learn: "同じルールの「移行を追加」で Glacier Flexible Retrieval・90日 を足します。" },
      ];
    },
  },
  /* 6 ---------------------------------------------------------------- */
  {
    id: "a6", cat: "コンピューティング", level: "実務", type: "build",
    practice: "前任者の手順書にキーが書いてあったら、まずロールに置き換えてキーを無効化します。起動テンプレートにしておくと、同じ設定で何台でも起動できます。",
    points: ["EC2 にはインスタンスプロファイルでロールを付ける", "ユーザーデータやコードにアクセスキーを埋め込まない", "起動テンプレートはバージョン管理でき、Auto Scaling でも使う"],
    svc: ["ec2", "iam"], app: "EC2", title: "起動テンプレートとIAMロール",
    goal: "前任者のスクリプトは、ユーザーデータにアクセスキーを書いて S3 を読んでいました。キーを使わず、IAM ロールで S3 を読む EC2 を起動テンプレートから起動します。",
    req: ["起動テンプレート：名前 web-template、AMI Amazon Linux 2023、インスタンスタイプは任意", "IAM インスタンスプロフィール：ec2-s3-readonly", "ユーザーデータにアクセスキー（AKIA… や aws_secret_access_key）を書かない", "このテンプレートからインスタンスを1台起動（サブネット public-a）"],
    steps: ["EC2 → 起動テンプレート →「起動テンプレートを作成」", "「高度な詳細」で IAM インスタンスプロフィールを選び、ユーザーデータからキーの行を消す", "テンプレートを選び「テンプレートからインスタンスを起動」", "上の「採点する」を押す"],
    note: "ロール ec2-s3-readonly（EC2 用・S3 読み取り専用）、app-vpc、public-a、web-sg は作ってあります。ロールを付けた EC2 は、期限つきの一時的な認証情報を自動で受け取り、期限が来ると自動で入れ替わります。",
    lessons: ["l-sc1", "l-pf2"],
    // 作成フォームの初期値（お題ごとに上書きできる）。前任者のスクリプトにはキーが書いてある
    defaults: { "lt-create": { ud: "#!/bin/bash\n# 前任者のスクリプト\nexport AWS_ACCESS_KEY_ID=AKIA-EXAMPLE-ONLY\nexport AWS_SECRET_ACCESS_KEY=example-secret-do-not-use\ndnf install -y nginx\naws s3 cp s3://app-assets/index.html /usr/share/nginx/html/\nsystemctl enable --now nginx" } },
    seed: () => { const S = emptyState(); seedRole(S); const { v } = baseNet(S); S.vpc.sgs.push({ id: "sg-0web1234", name: "web-sg", desc: "web", vpc: v.id, inb: [sgRule("HTTPS", "443", { kind: "any" })], outb: [sgRule("すべてのトラフィック", "すべて", { kind: "any" })], r: TOKYO }); return S; },
    checks: (S) => {
      const lt = inRegion(S, S.ec2.lts).find((x) => x.name === "web-template");
      const ins = inRegion(S, S.ec2.instances).find((x) => x.lt === lt?.id);
      const anyIns = inRegion(S, S.ec2.instances)[0];
      return [
        { ok: !!lt, label: "起動テンプレート web-template がある", hint: "起動テンプレートがないか、名前が違います。", lesson: "l-pf2", target: T.form("lt-create", "name", "ec2:lts", "ec2:lts", "ec2"), learn: "EC2 の左メニュー「起動テンプレート」→「起動テンプレートを作成」。起動テンプレートは、AMI・インスタンスタイプ・ネットワーク・ロールなど起動の設定をまとめたひな形です。" },
        { ok: lt?.profile === "ec2-s3-readonly", label: "テンプレートの IAM インスタンスプロフィールが ec2-s3-readonly", hint: "ロールを付けないと、アプリは S3 を読む権限を持てず、キーを置きたくなってしまいます。", lesson: "l-sc1", target: lt ? T.act("lt-create", "profile", "lt-edit", lt.id, "ec2:lts", "ec2") : T.form("lt-create", "profile", "ec2:lts", "ec2:lts", "ec2"), learn: "作成画面の下の「高度な詳細」で、IAM インスタンスプロフィールに ec2-s3-readonly を選びます。作った後なら、テンプレートを選んで「テンプレートを変更（新しいバージョン）」。" },
        { ok: !!lt && !hasKey(lt.ud), label: "ユーザーデータにアクセスキーが書かれていない", hint: "ユーザーデータは、インスタンスの中から読み出せます。キーを書くと漏れやすく、入れ替えも大変です。ロールがあれば、キーの行は要りません。", lesson: "l-sc1", target: lt ? T.act("lt-create", "ud", "lt-edit", lt.id, "ec2:lts", "ec2") : T.form("lt-create", "ud", "ec2:lts", "ec2:lts", "ec2"), learn: "「ユーザーデータ」の export AWS_ACCESS_KEY_ID… と export AWS_SECRET_ACCESS_KEY… の2行を消します。" },
        { ok: !!ins, label: "web-template からインスタンスを起動した", hint: "テンプレートを作っただけでは、インスタンスは動いていません。", lesson: "l-pf2", target: lt ? [`[data-form="ec2-launch"] [data-f="subnet"]`, `[data-do="ec2-launch"][data-for="${lt.id}"]`, `.aw-row[data-id="${lt.id}"]`, `[data-page="ec2:lts"]`, `[data-svc="ec2"]`] : [], learn: "起動テンプレートの一覧で web-template を選び、下の「テンプレートからインスタンスを起動」。" },
        { ok: !!ins && ins.profile === "ec2-s3-readonly" && !hasKey(ins.ud), label: "起動したインスタンスにロールが付き、キーが入っていない", hint: "テンプレートを直す前に起動したインスタンスは、古い設定のままです。インスタンスを選んで「IAM ロールを変更」するか、終了して直したテンプレートから起動し直します（キーが入っていたら終了して起動し直す）。", lesson: "l-sc1", target: ins ? [`[data-form="ec2-role"] [data-f="profile"]`, `[data-do="ec2-role"][data-for="${ins.id}"]`, `.aw-row[data-id="${ins.id}"]`, `[data-page="ec2:instances"]`] : anyIns ? [`.aw-row[data-id="${anyIns.id}"]`, `[data-page="ec2:instances"]`] : [], learn: "インスタンスの一覧で、ロールが ec2-s3-readonly になっているか確かめます。" },
      ];
    },
  },
  /* 7 ---------------------------------------------------------------- */
  {
    id: "a7", cat: "コンピューティング", level: "試験", type: "build",
    practice: "本番のWebシステムの基本形です。ALB を公開側に、インスタンスはプライベートに置き、Auto Scaling に台数を任せます。",
    points: ["ALB はレイヤー7、NLB はレイヤー4", "複数AZに分散して単一障害点をなくす", "ELB ヘルスチェックで応答しないインスタンスも入れ替える", "ターゲット追跡は目標値に合わせて台数を自動調整"],
    svc: ["ec2"], app: "EC2", title: "ALB と Auto Scaling（2つのAZ）",
    goal: "1つのAZが止まってもWebサイトが続くように、2つのAZにまたがる ALB と Auto Scaling グループを作り、負荷に合わせて台数を自動で増減させます。",
    req: ["ターゲットグループ：web-tg、ターゲットタイプ インスタンス、HTTP:80、VPC app-vpc", "ロードバランサー：Application Load Balancer、名前 web-alb、インターネット向け、public-a と public-c（2つのAZ）、セキュリティグループ alb-sg、リスナー HTTP:80 → web-tg に転送", "Auto Scaling グループ：web-asg、起動テンプレート web-template、サブネット private-a と private-c", "web-tg にアタッチし、ELB のヘルスチェックをオン", "希望する容量 2・最小 2・最大 4", "スケーリング：ターゲット追跡（平均 CPU 使用率、ターゲット値 50）"],
    steps: ["EC2 → ターゲットグループ → 作成", "ロードバランサー → 作成 → Application Load Balancer", "Auto Scaling グループ → 作成（ステップを順に進める）", "上の「採点する」を押す"],
    note: "app-vpc（public-a/c・private-a/c・NATゲートウェイ）、alb-sg（HTTP/HTTPS を全体から）、web-sg（80 を alb-sg から）、起動テンプレート web-template は作ってあります。",
    lessons: ["l-rs4"],
    seed: () => {
      const S = emptyState(); seedRole(S); const { v } = baseNet(S, { twoAz: true, nat: true });
      S.vpc.sgs.push({ id: "sg-0alb5678", name: "alb-sg", desc: "alb", vpc: v.id, inb: [sgRule("HTTP", "80", { kind: "any" }), sgRule("HTTPS", "443", { kind: "any" })], outb: [sgRule("すべてのトラフィック", "すべて", { kind: "any" })], r: TOKYO });
      S.vpc.sgs.push({ id: "sg-0web1234", name: "web-sg", desc: "web", vpc: v.id, inb: [sgRule("HTTP", "80", { kind: "sg", v: "sg-0alb5678" })], outb: [sgRule("すべてのトラフィック", "すべて", { kind: "any" })], r: TOKYO });
      S.ec2.lts.push({ id: "lt-0abc9876", name: "web-template", ver: 1, ami: "Amazon Linux 2023 AMI", type: "t3.micro", key: "", sg: "sg-0web1234", subnet: "", profile: "ec2-s3-readonly", ud: "#!/bin/bash\ndnf install -y nginx\nsystemctl enable --now nginx", r: TOKYO });
      return S;
    },
    checks: (S) => {
      const v = S.vpc.vpcs.find((x) => x.name === "app-vpc");
      const sn = (id) => S.vpc.subnets.find((s) => s.id === id);
      const tg = inRegion(S, S.ec2.tgs).find((x) => x.name === "web-tg");
      const lb = inRegion(S, S.ec2.lbs).find((x) => x.name === "web-alb");
      const asg = inRegion(S, S.ec2.asgs).find((x) => x.name === "web-asg");
      const lbSubs = lb ? Object.values(lb.map).map(sn).filter(Boolean) : [];
      const asgSubs = asg ? asg.subnets.map(sn).filter(Boolean) : [];
      const azN = (arr) => new Set(arr.map((s) => s.az)).size;
      const lt = S.ec2.lts.find((x) => x.name === "web-template");
      const asgT = (f) => asg ? [`[data-do="delete"][data-for="${asg.name}"]`, `.aw-row[data-id="${asg.name}"]`, `[data-page="ec2:asgs"]`] : T.form("asg-create", f, "ec2:asgs", "ec2:asgs", "ec2");
      return [
        { ok: !!tg && tg.ttype === "instance" && tg.proto === "HTTP" && String(tg.port) === "80" && tg.vpc === v?.id, label: "ターゲットグループ web-tg（インスタンス・HTTP:80・app-vpc）", hint: "ターゲットタイプ・プロトコル・ポート・VPC のどれかが要件と違います。違うときは削除して作り直します。", lesson: "l-rs4", target: T.form("tg-create", "ttype", "ec2:tgs", "ec2:tgs", "ec2"), learn: "EC2 の左メニュー「ターゲットグループ」→「ターゲットグループの作成」。ターゲットグループは、ロードバランサーが通信を振り分ける先（インスタンスの集まり）です。" },
        { ok: lb?.type === "application", label: "ロードバランサーが Application Load Balancer", hint: "HTTP/HTTPS を中身（パス・ホスト名）で振り分けるのは ALB（レイヤー7）です。NLB はレイヤー4（TCP/UDP）で、固定IPや超低遅延が要るとき向けです。", lesson: "l-rs4", target: T.form("lb-create", "type", "ec2:lbs", "ec2:lbs", "ec2"), learn: "左メニュー「ロードバランサー」→「ロードバランサーの作成」→ Application Load Balancer の「作成」。" },
        { ok: !!lb && lb.scheme === "internet-facing" && lbSubs.length >= 2 && azN(lbSubs) >= 2 && lbSubs.every((s) => isPublicSubnet(S, s)), label: "web-alb がインターネット向けで、2つのAZのパブリックサブネットにある", hint: "インターネット向けの ALB は、インターネットゲートウェイへの経路があるパブリックサブネットに置きます。AZ を2つ以上にするのは、1つのAZが止まっても受け付けを続けるためです（ALB は2つ以上のAZを選ぶ必要があります）。", lesson: "l-rs4", target: lb ? [`[data-do="delete"][data-for="${lb.name}"]`, `.aw-row[data-id="${lb.name}"]`] : T.form("lb-create", "map", "ec2:lbs", "ec2:lbs", "ec2"), learn: "「ネットワークマッピング」で ap-northeast-1a に public-a、ap-northeast-1c に public-c を選びます。" },
        { ok: !!lb && !!tg && lb.listeners.some((l) => l.proto === "HTTP" && String(l.port) === "80" && l.tg === tg.name), label: "リスナー HTTP:80 が web-tg に転送", hint: "リスナーは、どのポートで受けて、どこに送るかの決まりです。転送先が web-tg になっていません。", lesson: "l-rs4", target: lb ? [`[data-do="delete"][data-for="${lb.name}"]`, `.aw-row[data-id="${lb.name}"]`] : T.form("lb-create", "lis", "ec2:lbs", "ec2:lbs", "ec2"), learn: "「リスナーとルーティング」で HTTP:80、デフォルトアクションに web-tg を選びます。" },
        { ok: !!asg && asg.lt === lt?.id && asgSubs.length >= 2 && azN(asgSubs) >= 2 && asgSubs.every((s) => !isPublicSubnet(S, s)), label: "web-asg が web-template で、2つのAZのプライベートサブネットにある", hint: "Webサーバーはプライベートサブネットに置き、外からは ALB 経由でだけ受けます。2つのAZに分けると、片方のAZが止まってももう片方で続けられ、Auto Scaling が足りない分を起動し直します。", lesson: "l-rs4", target: asgT("subnets"), learn: "左メニュー「Auto Scaling グループ」→「Auto Scaling グループを作成」。起動テンプレート web-template、ネットワークで private-a と private-c を選びます。" },
        { ok: !!asg && asg.tg === "web-tg" && asg.elbhc, label: "web-asg が web-tg にアタッチされ、ELB ヘルスチェックがオン", hint: "ELB ヘルスチェックをオンにすると、アプリが応答しないインスタンスも Auto Scaling が入れ替えます。EC2 のヘルスチェックだけだと、インスタンスが動いていれば正常と見なされます。", lesson: "l-rs4", target: asgT("tg"), learn: "ステップ「他のサービスと統合」で「既存のロードバランサーにアタッチ」→ web-tg、「Elastic Load Balancing のヘルスチェックをオンにする」にチェック。" },
        { ok: !!asg && +asg.des === 2 && +asg.min === 2 && +asg.max === 4, label: "希望 2・最小 2・最大 4", hint: "最小を2にすると、2つのAZに1台ずつ置き続けられます。最大は増やしすぎを防ぐ上限です。", lesson: "l-rs4", target: asgT("des"), learn: "ステップ「グループサイズとスケーリング」で 希望する容量 2、最小 2、最大 4。" },
        { ok: asg?.policy?.kind === "target" && asg.policy.metric === "cpu" && String(asg.policy.target).trim() === "50", label: "ターゲット追跡（平均 CPU 使用率 50）", hint: "ターゲット追跡は、指標が目標値に近づくように台数を自動で増減します。しきい値や増減の台数を自分で決めるステップスケーリングより、設定がかんたんです。", lesson: "l-rs4", target: asgT("pol"), learn: "「自動スケーリング」で「ターゲット追跡スケーリングポリシー」、メトリクスタイプ「平均 CPU 使用率」、ターゲット値 50。" },
      ];
    },
  },
  /* 8 ---------------------------------------------------------------- */
  {
    id: "a8", cat: "データベース", level: "試験", type: "build",
    practice: "本番DBは最初からマルチAZにし、集計や分析の読み取りはリードレプリカへ逃がして本番の性能を守ります。",
    points: ["マルチAZ（DBインスタンス）のスタンバイは読み取りに使えない", "読み取りの拡張はリードレプリカ（非同期）", "リードレプリカには自動バックアップの有効化が必要"],
    svc: ["rds"], app: "RDS", title: "RDS マルチAZとリードレプリカ",
    goal: "注文データベースを、AZの障害でも自動で切り替わり、重いレポートの読み取りで本番が遅くならない構成で作ります。",
    req: ["エンジン：MySQL、テンプレート：本番稼働用", "可用性と耐久性：マルチ AZ DB インスタンス", "DB インスタンス識別子：app-db、認証情報は AWS Secrets Manager で管理", "接続：VPC app-vpc、DB サブネットグループ app-db-subnets、パブリックアクセス なし、セキュリティグループ db-sg", "自動バックアップ：有効（保持期間は既定のままでよい）", "レポート用にリードレプリカ app-db-replica を作る"],
    steps: ["RDS →「データベースの作成」", "作った app-db を選び「リードレプリカを作成」", "上の「採点する」を押す"],
    note: "app-vpc（private-a/c）、DB サブネットグループ app-db-subnets、db-sg は作ってあります。マルチ AZ DB インスタンスのスタンバイは、障害時の切り替え用に待っているだけで、読み取りには使えません。",
    lessons: ["l-rs6"],
    seed: () => {
      const S = emptyState(); const { v, pr, prc } = baseNet(S, { twoAz: true });
      S.rds.groups.push({ name: "app-db-subnets", vpc: v.id, subnets: [pr.id, prc.id], r: TOKYO });
      S.vpc.sgs.push({ id: "sg-0db45678", name: "db-sg", desc: "db", vpc: v.id, inb: [sgRule("MYSQL/Aurora", "3306", { kind: "cidr", v: "10.0.0.0/16" })], outb: [sgRule("すべてのトラフィック", "すべて", { kind: "any" })], r: TOKYO });
      return S;
    },
    checks: (S) => {
      const db = inRegion(S, S.rds.dbs).find((x) => x.id === "app-db");
      const rep = S.rds.dbs.find((x) => x.replicaOf === "app-db");
      const dT = (f) => db ? [`[data-do="delete"][data-for="app-db"]`, `.aw-row[data-id="app-db"]`, `[data-page="rds:dbs"]`] : T.form("rds-create", f, "rds:dbs", "rds:dbs", "rds");
      return [
        { ok: !!db && db.engine === "MySQL", label: "MySQL の app-db がある", hint: "DB がないか、識別子・エンジンが要件と違います。", lesson: "l-rs6", target: T.form("rds-create", "engine", "rds:dbs", "rds:dbs", "rds"), learn: "RDS の左メニュー「データベース」→「データベースの作成」。エンジンのタイプ MySQL。" },
        { ok: db?.depl === "multi-inst", label: "マルチ AZ DB インスタンスで配置", hint: "単一の DB インスタンスでは、そのAZが止まると DB も止まります。マルチ AZ にすると別のAZにスタンバイを置き、障害時に自動で切り替えます（エンドポイントはそのまま）。", lesson: "l-rs6", target: dT("depl"), learn: "「可用性と耐久性」で「マルチ AZ DB インスタンス」を選びます。" },
        { ok: !!db && !db.pub && db.group === "app-db-subnets" && db.sg === "sg-0db45678", label: "パブリックアクセスなし・app-db-subnets・db-sg", hint: "DB はインターネットから直接つなげません。パブリックアクセスは「なし」、サブネットグループはプライベートサブネットの app-db-subnets、セキュリティグループは db-sg にします。", lesson: "l-rs6", target: dT("pub"), learn: "「接続」で VPC app-vpc、DB サブネットグループ app-db-subnets、パブリックアクセス「なし」、既存の VPC セキュリティグループ db-sg。" },
        { ok: !!db && +db.backup > 0, label: "自動バックアップが有効", hint: "自動バックアップを無効（保持期間 0）にすると、特定の時点への復元ができず、リードレプリカも作れません。", lesson: "l-rs6", target: dT("backup"), learn: "「追加設定」の「自動バックアップを有効にします」にチェックを入れたままにします。" },
        { ok: !!rep, label: "リードレプリカ app-db-replica がある", hint: "マルチ AZ DB インスタンスのスタンバイは読み取りに使えません。読み取りの負荷を本番から分けるには、リードレプリカ（非同期でコピーされる読み取り専用の DB）を作り、レポート処理はそちらのエンドポイントにつなぎます。", lesson: "l-rs6", target: db ? [`[data-form="rds-replica"] [data-f="id"]`, `[data-do="rds-replica"][data-for="app-db"]`, `.aw-row[data-id="app-db"]`, `[data-page="rds:dbs"]`, `[data-svc="rds"]`] : [], learn: "データベースの一覧で app-db を選び、下の「リードレプリカを作成」。識別子 app-db-replica。" },
      ];
    },
  },
  /* 9 ---------------------------------------------------------------- */
  {
    id: "a9", cat: "監視", level: "入門", type: "build",
    practice: "CPU・エラー数・キューの長さなど、止まる前の兆しにアラームを付け、SNS でチームに知らせるのが運用の第一歩です。",
    points: ["CloudWatch アラームの状態は OK・アラーム・データ不足", "SNS の Eメール購読は確認されるまで届かない", "FIFO トピックは Eメールに配信できない"],
    svc: ["sns", "cw"], app: "CloudWatch", title: "CloudWatch アラームを SNS で通知",
    goal: "Webサーバー web-1 の CPU 使用率が高い状態が続いたら、運用チームにメールで知らせます。",
    req: ["SNS トピック：タイプ スタンダード、名前 ops-alerts", "サブスクリプション：プロトコル Eメール、エンドポイント ops@example.com、確認済みにする", "CloudWatch アラーム：EC2 のインスタンス別メトリクス web-1 の CPUUtilization、統計 平均、期間 5分", "条件：80 より大きい（>）", "アラーム状態になったら ops-alerts に通知、アラーム名 web-1-cpu-high"],
    steps: ["SNS →「トピックの作成」", "サブスクリプション →「サブスクリプションの作成」→ 選んで「確認リンクを開く（練習）」", "CloudWatch → アラーム →「アラームの作成」（ステップを順に）", "上の「採点する」を押す"],
    note: "インスタンス web-1 は動いています。本物の Eメールのサブスクリプションは、受信者が届いたメールの確認リンクを押すまで「確認保留中」で、通知は届きません。練習では、その操作をボタンで代わりにします。",
    lessons: ["l-rs7", "l-rs1"],
    seed: () => { const S = emptyState(); const { pa } = baseNet(S); S.ec2.instances.push({ id: "i-0web1a2b3c", name: "web-1", lt: "", ami: "Amazon Linux 2023 AMI", type: "t3.small", profile: "", ud: "", subnet: pa.id, r: TOKYO }); return S; },
    checks: (S) => {
      const tp = inRegion(S, S.sns.topics).find((x) => x.name === "ops-alerts");
      const sb = tp && S.sns.subs.find((x) => x.topic === tp.arn && x.proto === "email" && x.ep.trim().toLowerCase() === "ops@example.com");
      const al = inRegion(S, S.cw.alarms).find((x) => x.name === "web-1-cpu-high");
      const alT = (f) => al ? [`[data-do="delete"][data-for="${al.name}"]`, `.aw-row[data-id="${al.name}"]`, `[data-page="cw:alarms"]`] : T.form("cw-alarm", f, "cw:alarms", "cw:alarms", "cw");
      return [
        { ok: tp?.type === "standard", label: "スタンダードの SNS トピック ops-alerts がある", hint: "FIFO トピックは Eメールに配信できません（購読できるのは SQS キュー）。メールで知らせるにはスタンダードを選びます。", lesson: "l-rs1", target: tp ? [`[data-do="delete"][data-for="${tp.arn}"]`, `.aw-row[data-id="${tp.arn}"]`] : T.form("sns-topic", "type", "sns:topics", "sns:topics", "sns"), learn: "SNS の左メニュー「トピック」→「トピックの作成」。タイプ スタンダード、名前 ops-alerts。SNS は、1つの通知を登録した宛先（メールなど）へまとめて配る仕組みです。" },
        { ok: !!sb, label: "ops@example.com への Eメールのサブスクリプション", hint: "トピックに宛先（サブスクリプション）がないと、通知はどこにも届きません。", lesson: "l-rs1", target: T.form("sns-sub", "proto", "sns:subs", "sns:subs", "sns"), learn: "左メニュー「サブスクリプション」→「サブスクリプションの作成」。トピック ops-alerts、プロトコル Eメール、エンドポイント ops@example.com。" },
        { ok: sb?.status === "confirmed", label: "サブスクリプションが確認済み", hint: "Eメールのサブスクリプションは、受信者が確認リンクを押すまで「確認保留中」で、通知が届きません。", lesson: "l-rs1", target: sb ? [`[data-do="sns-confirm"][data-for="${sb.id}"]`, `.aw-row[data-id="${sb.id}"]`, `[data-page="sns:subs"]`, `[data-svc="sns"]`] : [], learn: "サブスクリプションを選び、下の「確認リンクを開く（練習）」を押します（本物では、届いたメールのリンクを押します）。" },
        { ok: !!al && al.metric === "CPUUtilization" && al.inst === "i-0web1a2b3c" && al.stat === "平均" && String(al.period) === "300", label: "アラーム web-1-cpu-high が web-1 の CPUUtilization（平均・5分）を見ている", hint: "アラームがないか、見ているメトリクス・インスタンス・統計・期間が要件と違います。", lesson: "l-rs7", target: alT("metric"), learn: "CloudWatch の左メニュー「すべてのアラーム」→「アラームの作成」。メトリクスで EC2 → インスタンス別メトリクス → web-1 の CPUUtilization を選びます。" },
        { ok: !!al && al.cmp === ">" && String(al.th).trim() === "80", label: "条件が「80 より大きい」", hint: "しきい値の比べ方か値が要件と違います。", lesson: "l-rs7", target: alT("cmp"), learn: "「条件」で しきい値の種類 静的、「より大きい」、値 80。" },
        { ok: !!al && !!tp && al.state === "ALARM" && al.topic === tp.arn, label: "アラーム状態で ops-alerts に通知", hint: "トリガーを「OK」にすると、回復したときにしか知らせません。高い状態になったときに知らせるには「アラーム状態」を選び、通知先に ops-alerts を選びます。", lesson: "l-rs7", target: alT("state"), learn: "「アクションの設定」で アラーム状態トリガー「アラーム状態」、SNS トピック ops-alerts。" },
      ];
    },
  },
  /* 10 --------------------------------------------------------------- */
  {
    id: "a10", cat: "コスト", level: "入門", type: "build",
    practice: "新しいアカウントを作ったら最初に予算を設定します。予測コストのアラートで、月末より前に気づけます。",
    points: ["Budgets は知らせる仕組み（自動で止めるには予算アクション）", "実際のコストと予測コストの両方でアラートを出せる", "コスト予算と使用量予算の違い"],
    svc: ["budgets"], app: "Budgets", title: "AWS Budgets で月の予算とアラート",
    goal: "使いすぎに早く気づけるように、月の予算を決め、実際のコストと予測コストの両方でメールを受け取ります。",
    req: ["予算のタイプ：コスト予算（カスタマイズ）", "名前 monthly-budget、期間 月別、予算更新のタイプ 定期予算、固定の予算額 100 USD（この練習の入力値）", "アラート1：実際のコストが予算の 80% を超えたら ops@example.com にメール", "アラート2：予測コストが予算の 100% を超えたら ops@example.com にメール"],
    steps: ["Billing and Cost Management → 予算 →「予算を作成」", "ステップを順に進め、アラートのしきい値を2つ作る", "上の「採点する」を押す"],
    note: "Budgets は使いすぎを知らせる仕組みで、予算を超えても自動でリソースを止めはしません（止めたいときは予算アクションを別に設定します）。",
    lessons: ["l-co1"],
    seed: () => emptyState(),
    checks: (S) => {
      const b = S.budgets.find((x) => x.name === "monthly-budget");
      const al = (kind, th) => b?.alerts.some((a) => a.kind === kind && String(a.th).trim() === String(th) && a.email.trim().toLowerCase() === "ops@example.com");
      const bT = (f) => b ? [`[data-do="delete"][data-for="${b.name}"]`, `.aw-row[data-id="${b.name}"]`, `[data-page="budgets:list"]`] : T.form("budget-create", f, "budgets:list", "budgets:list", "budgets");
      return [
        { ok: b?.type === "cost", label: "コスト予算 monthly-budget がある", hint: "予算がないか、タイプがコスト予算ではありません（使用量予算は、料金ではなく使った量で見ます）。", lesson: "l-co1", target: T.form("budget-create", "type", "budgets:list", "budgets:list", "budgets"), learn: "左メニュー「予算」→「予算を作成」。予算の設定「カスタマイズ（アドバンスト）」、予算タイプ「コスト予算」。" },
        { ok: b?.period === "月別" && b.renew === "定期予算", label: "期間が月別・定期予算", hint: "毎月くり返し見るので、期間は月別、更新のタイプは定期予算（毎月リセットされる）にします。", lesson: "l-co1", target: bT("period"), learn: "「予算額を設定」で 期間 月別、予算更新のタイプ 定期予算。" },
        { ok: !!b && String(b.amount).trim() === "100", label: "固定の予算額 100 USD", hint: "予算額が要件と違います。", lesson: "l-co1", target: bT("amount"), learn: "「予算設定方法」固定、「予算額」に 100。" },
        { ok: !!al("actual", 80), label: "実際のコストが 80% でメール", hint: "「実際のコスト」のアラートは、もう使った分が、しきい値を超えたときに知らせます。", lesson: "l-co1", target: bT("alerts"), learn: "「アラートを設定」で しきい値 80（予算額の%）、トリガー「実際」、Eメール受信者 ops@example.com。" },
        { ok: !!al("forecast", 100), label: "予測コストが 100% でメール", hint: "「予測」のアラートなら、月の途中でも「このままだと予算を超える」と分かった時点で知らせます。実際のコストだけだと、超えてから気づきます。", lesson: "l-co1", target: bT("alerts"), learn: "「アラートのしきい値を追加」で しきい値 100、トリガー「予測」、Eメール受信者 ops@example.com。" },
      ];
    },
  },
  /* 11 --------------------------------------------------------------- */
  {
    id: "a11", cat: "ネットワーク", level: "入門", type: "fix",
    practice: "「サーバーを立てたのに外から見えない」は、新しい環境の立ち上げで最もよくある相談です。経路（ルートテーブル）→ 公開用の IP → 通信の許可（セキュリティグループ）の順に、外から中へたどって確かめます。",
    points: ["パブリックサブネットかどうかは、関連付いたルートテーブルの 0.0.0.0/0 → IGW で決まる", "サブネットに関連付けがなければメインルートテーブルが効く", "インターネットから直接つなぐには、パブリック IPv4（Elastic IP など）が必要", "Elastic IP は使っていなくても料金がかかる"],
    svc: ["vpc", "ec2"], app: "VPC", title: "Webサーバーに外から届かない：経路とIP",
    symptom: "新しい Web サーバー web-1（public-a に配置）に、インターネットのブラウザから http:// でつなぐとタイムアウトします。セキュリティグループは HTTP を全体に許可してあるはず、と担当者は言っています。",
    goal: "web-1 にインターネットから HTTP でつながるように、経路と IP アドレスの誤りを見つけて直します。ただし private-a は、外から入れないプライベートのままにします。",
    req: ["public-a がパブリックサブネットになる（0.0.0.0/0 → インターネットゲートウェイ）", "web-1 に Elastic IP を関連付ける（固定のグローバル IP）", "private-a はプライベートのまま（メインルートテーブルにインターネットゲートウェイへの経路を足さない）", "割り当てた Elastic IP を、どこにも関連付けずに放置しない", "web-sg の HTTP（80）は全体に許可したまま"],
    steps: ["まず調べる：サブネットの一覧・詳細で、public-a に効いているルートテーブルの中身を見る", "public-rt の「明示的なサブネットの関連付け」に public-a が入っているかを確かめる", "インスタンス web-1 の詳細で、パブリック IPv4 アドレスがあるかを見る", "直す：ルートテーブルの関連付け、Elastic IP の割り当てと関連付け", "上の「採点する」を押す"],
    note: "VPC・サブネット・インターネットゲートウェイ・public-rt・web-sg・web-1 は作ってあります。メインルートテーブルは「関連付けのないサブネット」すべてに効くので、足す経路には注意します。",
    lessons: ["l-sc3"],
    seed: () => {
      const S = emptyState(); const { v, pa } = baseNet(S);
      S.vpc.rtbs.find((t) => t.name === "public-rt").assoc = [];
      const web = sgAdd(S, "sg-0web1234", "web-sg", v.id, [sgRule("HTTP", "80", { kind: "any" })]);
      addInst(S, { id: "i-0web1a2b3c", name: "web-1", subnet: pa.id, sg: web.id });
      return S;
    },
    checks: (S) => {
      const v = S.vpc.vpcs[0]; const pa = byName(S.vpc.subnets, "public-a"), pr = byName(S.vpc.subnets, "private-a");
      const w = byName(S.ec2.instances, "web-1"); const pub = S.vpc.rtbs.find((t) => t.name === "public-rt"); const main = v && mainRtb(S, v.id);
      const eip = S.vpc.eips.find((e) => e.inst === w?.id); const idle = S.vpc.eips.filter((e) => !e.inst && !S.vpc.nats.some((n) => n.eip === e.id));
      const web = byName(S.vpc.sgs, "web-sg");
      return [
        C(!!pa && isPublicSubnet(S, pa), "public-a がパブリックサブネット（0.0.0.0/0 → インターネットゲートウェイ）", "l-sc3", "public-a には経路が足りません。public-rt は 0.0.0.0/0 → インターネットゲートウェイ の経路を持っていますが、public-a に関連付けていないため、public-a には「local だけ」のメインルートテーブルが効いています。", "ルートテーブルの一覧で public-rt を選び、「サブネットの関連付けを編集」で public-a にチェックします。", T.act("rtb-assoc", "assoc", "rtb-assoc", pub?.id, "vpc:rtbs", "vpc")),
        C(!!pr && !isPublicSubnet(S, pr), "private-a はプライベートのまま", "l-sc3", "メインルートテーブルに 0.0.0.0/0 → インターネットゲートウェイ を足すと、関連付けのないサブネット（private-a も）まで、すべてパブリックになります。足すのは public-rt にだけです。", "メインルートテーブルから、インターネットゲートウェイへの経路を消します。", T.act("rtb-routes", "routes", "rtb-routes", main?.id, "vpc:rtbs", "vpc")),
        C(!!w && !!eip, "web-1 に Elastic IP が関連付いている", "l-sc3", "web-1 にはパブリック IPv4 アドレスがありません。経路があっても、インターネットから見える IP アドレスがなければ、外からは届きません。Elastic IP を割り当てて web-1 に関連付けます。", "左メニュー「Elastic IP」→「Elastic IP アドレスを割り当てる」。できた行を選び、「Elastic IP アドレスの関連付け」で web-1 を選びます。", idle[0] ? T.act("eip-assoc", "inst", "eip-assoc", idle[0].id, "vpc:eips", "vpc") : [`[data-createfn="vpc:eips"]`, `[data-page="vpc:eips"]`, `[data-svc="vpc"]`]),
        C(idle.length === 0, "使われていない Elastic IP がない", "l-sc3", "Elastic IP は、どこにも関連付けていなくても料金がかかります。割り当てたら必ず関連付けるか、使わないなら解放します。", "関連付けのない Elastic IP を選び、「Elastic IP アドレスの解放」で解放します。", idle[0] ? [`[data-do="delete"][data-for="${idle[0].id}"]`, `.aw-row[data-id="${idle[0].id}"]`, `[data-page="vpc:eips"]`, `[data-svc="vpc"]`] : []),
        C(allowsFromAny(web, 80), "web-sg：HTTP（80）を 0.0.0.0/0 から許可（そのまま）", "l-sc3", "セキュリティグループの HTTP の許可は、もともと正しい設定でした。原因は経路と IP でした。変更するときは、原因の層（経路 → IP → 許可の順）を切り分けて、動いているところは触りません。", "web-sg のインバウンドに、HTTP（80）・Anywhere-IPv4 の行を残します。", T.act("sg-inbound", "inb", "sg-inbound", web?.id, "vpc:sgs", "vpc")),
      ];
    },
  },
  /* 12 --------------------------------------------------------------- */
  {
    id: "a12", cat: "ネットワーク", level: "実務", type: "fix",
    practice: "「SSH は通るのに、Web だけ見えない」のような相談では、セキュリティグループのルール（ポートと送信元）を1行ずつ読みます。あわせて、必要以上に開いている入口がないかも、同時に確かめます。",
    points: ["セキュリティグループは許可ルールだけ。足りないポート・送信元がないかを見る", "送信元 0.0.0.0/0 は、本当に全世界に公開してよいポートだけにする", "SSH を全体に開けず、Systems Manager Session Manager や、マイ IP だけの許可にする", "戻りの通信は自動で許可される（ステートフル）ので、アウトバウンドを足す必要はない"],
    svc: ["vpc", "ec2"], app: "VPC", title: "HTTPS だけ届かない：セキュリティグループ",
    symptom: "web-1 に https:// でつなぐとタイムアウトします。SSH は問題なくつながります。経路とパブリック IP は確認済みで、ほかのサーバーは正常です。",
    goal: "web-1 を誰でも HTTPS で見られるようにしつつ、不要な入口は閉じます。",
    req: ["web-sg：HTTPS（443）を 0.0.0.0/0 から許可", "SSH（22）を 0.0.0.0/0 に開けない（使うならマイ IP だけ。なければ閉じる）", "上の2つ以外のポートを、全体（0.0.0.0/0）に開けない"],
    steps: ["まず調べる：web-sg のインバウンドルールを開き、ポートと送信元を1行ずつ読む", "HTTPS（443）の送信元が、誰でも見られる範囲になっているかを確かめる", "SSH の送信元が広すぎないかを確かめる", "直す：「インバウンドルールを編集」", "上の「採点する」を押す"],
    note: "web-1 は public-a にあり、Elastic IP も付いています（経路も IP も正常）。セキュリティグループはステートフルなので、戻りの通信のためにアウトバウンドを足す必要はありません。",
    lessons: ["l-sc3"],
    seed: () => {
      const S = emptyState(); const { v, pa } = baseNet(S);
      const web = sgAdd(S, "sg-0web1234", "web-sg", v.id, [sgRule("SSH", "22", { kind: "any" }), sgRule("HTTPS", "443", { kind: "cidr", v: "10.0.0.0/16" })]);
      S.vpc.eips.push({ id: "eipalloc-0web0001", ip: "203.0.113.50", inst: "i-0web1a2b3c", r: TOKYO });
      addInst(S, { id: "i-0web1a2b3c", name: "web-1", subnet: pa.id, sg: web.id, pub: "203.0.113.50" });
      return S;
    },
    checks: (S) => {
      const web = byName(S.vpc.sgs, "web-sg"); const rows = web?.inb || [];
      const wT = web ? T.act("sg-inbound", "inb", "sg-inbound", web.id, "vpc:sgs", "vpc") : [];
      return [
        C(allowsFromAny(web, 443) && rows.some((r) => r.port === "443" && ruleCidr(r.src) === "0.0.0.0/0"), "web-sg：HTTPS（443）を 0.0.0.0/0 から許可", "l-sc3", "今の HTTPS（443）の許可は、VPC の中（10.0.0.0/16）からだけです。インターネットの利用者は VPC の外なので、拒否されてタイムアウトになります。Web サイトは、送信元を 0.0.0.0/0（Anywhere-IPv4）にします。", "web-sg を選び「インバウンドルールを編集」。HTTPS の行の「ソースの種類」を Anywhere-IPv4 に変えます。", wT),
        C(!rows.some((r) => portHit(r, 22) && ruleCidr(r.src) === "0.0.0.0/0"), "SSH（22）を 0.0.0.0/0 に開けていない", "l-sc3", "SSH を全世界に開けると、パスワードや鍵への総当たり攻撃の対象になります。SSH が要るなら送信元を「マイ IP」だけにするか、Systems Manager Session Manager を使って 22 番を閉じます。", "SSH の行を削除するか、ソースの種類を「マイ IP」に変えます。", wT),
        C(rows.length > 0 && rows.every((r) => ruleCidr(r.src) !== "0.0.0.0/0" || r.port === "443"), "443 以外を、全体（0.0.0.0/0）に開けていない", "l-sc3", "「つながらないから」と、すべてのトラフィックや多数のポートを全体に開けるのは、最もやってはいけない直し方です。必要なポートだけを、必要な相手にだけ開けます。", "0.0.0.0/0 に開いているのは HTTPS（443）の1行だけにします。", wT),
      ];
    },
  },
  /* 13 --------------------------------------------------------------- */
  {
    id: "a13", cat: "ストレージ", level: "実務", type: "fix",
    practice: "「アクセス拒否（AccessDenied）」の切り分けは、呼ぶ側（ロールの許可）と呼ばれる側（バケットポリシー）の両方を見ます。さらに、1つでも明示的な拒否があれば、ほかの許可は効きません。",
    points: ["IAM の判定：明示的な拒否（Deny）がいちばん強い。次に許可（Allow）。どちらもなければ暗黙の拒否", "同じアカウントでは、アイデンティティベースの許可かリソースベースの許可のどちらかがあればよい（拒否がなければ）", "直し方でも最小特権：管理者権限や、バケットの全体公開で「とりあえず通す」のはだめ", "バケットを公開しない（ブロックパブリックアクセス ON）"],
    svc: ["iam", "s3"], app: "S3", title: "S3 のファイルが EC2 から読めない",
    symptom: "EC2 の app-1 から aws s3 cp s3://app-reports-xyz/report.csv . を実行すると「AccessDenied」になります。前任者は「ロールは付けたはず」と言っています。",
    goal: "app-1（ロール ec2-app-role）が、バケット app-reports-xyz のファイルを読めるようにします。必要な権限だけを足し、バケットは非公開のままにします。",
    req: ["ロール ec2-app-role に、S3 の読み取り（AmazonS3ReadOnlyAccess）を付ける", "バケットポリシーに、ec2-app-role（または全員）の読み取りを拒否する（Deny）ステートメントを残さない", "管理者・フルアクセスなどの強い権限は付けない（最小特権）", "バケットは非公開のまま（ブロックパブリックアクセス ON・全員への許可なし）"],
    steps: ["まず調べる：IAM → ロール → ec2-app-role の許可ポリシーを見る", "次に S3 → バケット app-reports-xyz の詳細で、バケットポリシーの中身を見る", "直す：ロールの「許可を管理」、バケットの「バケットポリシーを編集」", "上の「採点する」を押す"],
    note: "app-1 には、ロール ec2-app-role が付いています（インスタンスプロファイル経由）。バケットポリシーは、バケットのリソースに付ける許可・拒否のルールです。",
    lessons: ["l-sc1", "l-sc5"],
    seed: () => {
      const S = emptyState(); const { pa } = baseNet(S);
      addRole(S, "ec2-app-role", { kind: "service", svc: "EC2" }, ["CloudWatchAgentServerPolicy"], "app-1 に付けているロール");
      addInst(S, { id: "i-0app1a2b3c", name: "app-1", subnet: pa.id, profile: "ec2-app-role" });
      addBucket(S, "app-reports-xyz", { ver: true, policy: [{ eff: "Deny", pr: "role:ec2-app-role", act: "s3:*" }] });
      return S;
    },
    checks: (S) => {
      const r = byName(S.iam.roles, "ec2-app-role"); const b = S.s3.buckets.find((x) => x.name === "app-reports-xyz"); const pol = b?.policy || [];
      const roleT = T.act("iam-attach", "pol", "iam-attach", r?.name, "iam:roles", "iam"); const bT = T.act("s3-policy", "st", "s3-policy", b?.name, "s3:buckets", "s3");
      return [
        C(!!r?.policies.includes("AmazonS3ReadOnlyAccess"), "ロール ec2-app-role に AmazonS3ReadOnlyAccess が付いている", "l-sc1", "ロールの許可ポリシーは CloudWatchAgentServerPolicy だけで、S3 を読む許可がありません。許可がなければ、暗黙の拒否で AccessDenied になります。", "IAM → ロール → ec2-app-role を選び、「許可を管理」で AmazonS3ReadOnlyAccess にチェックします。", roleT),
        C(!pol.some((p) => p.eff === "Deny" && (p.pr === "*" || p.pr === "role:ec2-app-role") && GET_OK(p)), "バケットポリシーに、読み取りを拒否するステートメントがない", "l-sc1", "バケットポリシーに、ec2-app-role への明示的な拒否（Deny）が残っています。明示的な拒否は、ほかのどんな許可よりも優先されるため、ロールに許可を足すだけでは読めません。", "S3 → バケット app-reports-xyz を選び「バケットポリシーを編集」。Deny の行を削除します。", bT),
        C(!!r && !r.policies.some((p) => BROAD_POL.includes(p)), "強い権限（管理者・フルアクセス）を付けていない", "l-sc1", "「通らないから」と AdministratorAccess や S3FullAccess を付けるのは、最小特権に反します。読むだけなら読み取り専用で足ります。", "付けるのは AmazonS3ReadOnlyAccess だけ。強い権限は「許可を管理」でチェックを外します。", roleT),
        C(!!b?.bpa && !pol.some((p) => p.eff === "Allow" && p.pr === "*"), "バケットを公開していない（ブロックパブリックアクセス ON・全員への許可なし）", "l-sc5", "バケットを全員に公開すれば読めますが、社内レポートが誰にでも見えてしまいます。同じアカウントのロールなら、ロール側の許可で読めます。", "ブロックパブリックアクセスは ON のまま。バケットポリシーに「全員（*）」の許可を足しません。", bT),
      ];
    },
  },
  /* 14 --------------------------------------------------------------- */
  {
    id: "a14", cat: "コンピューティング", level: "実務", type: "fix",
    practice: "ターゲットが unhealthy のとき、ログに出る理由（タイムアウトか、HTTP ステータスか）が切り分けの最初の手がかりです。タイムアウトは通信の許可、404 などはアプリとヘルスチェックのパスのずれです。",
    points: ["ヘルスチェックは ALB から各ターゲットへ送る。ターゲットのセキュリティグループで ALB からの通信を許可する", "送信元には ALB のセキュリティグループを指定する（IP を並べない）", "ヘルスチェックのパスは、アプリが成功（200 台）を返すパスにする", "異常なターゲットには ALB はリクエストを送らない"],
    svc: ["ec2", "vpc"], app: "EC2", title: "ALB のターゲットが unhealthy",
    symptom: "ALB の URL にアクセスすると「503 Service Temporarily Unavailable」になります。ターゲットグループ web-tg のターゲット web-1 が、ずっと unhealthy です。サーバーの中でアプリは動いています。",
    goal: "ALB の裏の web-1 を healthy にして、ALB 経由で表示できるようにします。必要な通信だけを許可します。",
    req: ["web-tg のヘルスチェックパスを、アプリが応答するパス（/healthz）にする", "web-sg：HTTP（80）を、alb-sg（ALB のセキュリティグループ）から許可する", "web-sg を 0.0.0.0/0 に開けない", "ターゲット web-1 が healthy になる"],
    steps: ["まず調べる：ターゲットグループ web-tg の詳細で、ターゲットの「ヘルスステータスの詳細」を読む", "ステータスの理由（タイムアウトか、HTTP コードか）から、通信の許可とパスのどちらが原因かを考える", "web-sg のインバウンドと、アプリの応答パス（詳細の説明）を確かめる", "直す：ターゲットグループの「ヘルスチェックを編集」、web-sg の「インバウンドルールを編集」", "上の「採点する」を押す"],
    note: "web-alb（alb-sg）と web-tg、web-1（web-sg）は作ってあります。このアプリは /healthz で成功（200）を返します。ターゲットの状態は、直すたびに変わります。",
    lessons: ["l-rs4"],
    seed: () => {
      const S = emptyState(); const { v, pa, pr, pc } = baseNet(S, { twoAz: true, nat: true });
      const alb = sgAdd(S, "sg-0alb5678", "alb-sg", v.id, [sgRule("HTTP", "80", { kind: "any" })]);
      const web = sgAdd(S, "sg-0web1234", "web-sg", v.id, [sgRule("HTTP", "80", { kind: "cidr", v: "192.0.2.0/24" })]);
      const i = addInst(S, { id: "i-0web1a2b3c", name: "web-1", subnet: pr.id, sg: web.id });
      S.ec2.tgs.push({ name: "web-tg", ttype: "instance", proto: "HTTP", port: "80", vpc: v.id, hc: "/health", appPath: "/healthz", targets: [i.id], r: TOKYO });
      S.ec2.lbs.push({ name: "web-alb", type: "application", scheme: "internet-facing", vpc: v.id, map: { "ap-northeast-1a": pa.id, "ap-northeast-1c": pc.id }, sg: alb.id, listeners: [{ proto: "HTTP", port: "80", tg: "web-tg" }], r: TOKYO });
      return S;
    },
    checks: (S) => {
      const tg = S.ec2.tgs.find((t) => t.name === "web-tg"); const alb = byName(S.vpc.sgs, "alb-sg"), web = byName(S.vpc.sgs, "web-sg");
      const ts = tg ? tgTargets(S, tg) : []; const sgT = T.act("sg-inbound", "inb", "sg-inbound", web?.id, "vpc:sgs", "vpc");
      return [
        C(!!tg && tg.hc === tg.appPath, "web-tg のヘルスチェックパスが、アプリの応答パス（/healthz）", "l-rs4", "ヘルスチェックのパスが /health のままですが、アプリは /healthz で成功を返します。存在しないパスには 404 が返り、異常と判定されます（ステータスの理由：HTTP コード）。", "ターゲットグループ web-tg を選び、「ヘルスチェックを編集」でパスを /healthz に変えます。", T.act("tg-edit", "hc", "tg-edit", tg?.name, "ec2:tgs", "ec2")),
        C(allowsFromSg(web, 80, alb), "web-sg：HTTP（80）を alb-sg から許可", "l-rs4", "web-sg の HTTP（80）は、社内の IP 範囲（192.0.2.0/24）だけの許可です。ALB からのヘルスチェックや転送はここに含まれず、届きません（ステータスの理由：タイムアウト）。送信元を ALB のセキュリティグループにします。", "web-sg を選び「インバウンドルールを編集」。HTTP の「ソースの種類」をセキュリティグループにして alb-sg を選びます。", sgT),
        C(!!web && !openAny(web), "web-sg を 0.0.0.0/0 に開けていない", "l-sc3", "Web サーバーは ALB の後ろにあり、利用者は ALB だけに接続します。サーバー自身を全体に開けると、ALB を通らない直接のアクセスを許してしまいます。", "web-sg の送信元は、alb-sg の1行だけにします。", sgT),
        C(!!tg && ts.length > 0 && ts.every((t) => t.state === "healthy"), "ターゲット web-1 のヘルスステータスが healthy", "l-rs4", "ヘルスチェックのパスと、通信の許可の両方がそろわないと healthy になりません。ターゲットグループの詳細で、ステータスの理由を確かめます。", "ターゲットグループ web-tg の詳細の「ターゲット」の表で、web-1 の状態を見ます。", [`.aw-row[data-id="web-tg"]`, `[data-page="ec2:tgs"]`, `[data-svc="ec2"]`]),
      ];
    },
  },
  /* 15 --------------------------------------------------------------- */
  {
    id: "a15", cat: "データベース", level: "実務", type: "fix",
    practice: "アプリから DB に接続できないとき、DB 側のセキュリティグループの「送信元」を最初に見ます。アプリのサーバーが増減しても壊れないように、IP ではなくセキュリティグループで許可します。",
    points: ["DB は非公開（パブリックアクセスなし）のまま、アプリのセキュリティグループからだけ許可する", "古いサブネットの IP が残っていることがある（作り直し・引っ越しの後）", "接続のタイムアウトはセキュリティグループ、認証エラーはユーザー・パスワード", "DB を 0.0.0.0/0 に開けたり、パブリックにして直すのは禁物"],
    svc: ["vpc", "rds"], app: "RDS", title: "アプリが RDS に接続できない",
    symptom: "アプリサーバー app-1 から mysql で app-db に接続すると「Connection timed out」になります。この DB は先月、サブネットを作り直した環境に引っ越したばかりです。",
    goal: "app-1 から app-db（MySQL）につながるようにします。DB はインターネットに公開せず、アプリからだけの許可にします。",
    req: ["db-sg：MySQL/Aurora（3306）を、app-sg（アプリのセキュリティグループ）から許可", "db-sg に、IP アドレス（CIDR）での許可（古い範囲）を残さない", "db-sg を 0.0.0.0/0 に開けない", "app-db は、パブリックアクセスなしのままにする"],
    steps: ["まず調べる：データベース app-db の詳細で、パブリックアクセスと、付いているセキュリティグループを確かめる", "セキュリティグループ db-sg のインバウンドルールで、ポートと送信元を読む", "app-1 に付いているセキュリティグループ（app-sg）を確かめる", "直す：db-sg の「インバウンドルールを編集」", "上の「採点する」を押す"],
    note: "app-1（app-sg）と app-db（db-sg・非公開）は作ってあります。タイムアウトは「通信が届いていない」サインで、ID・パスワードの誤りなら別のエラーになります。",
    lessons: ["l-sc3", "l-rs6"],
    seed: () => {
      const S = emptyState(); const { v, pr, prc } = baseNet(S, { twoAz: true });
      S.rds.groups.push({ name: "app-db-subnets", vpc: v.id, subnets: [pr.id, prc.id], r: TOKYO });
      const app = sgAdd(S, "sg-0app9999", "app-sg", v.id, [sgRule("HTTPS", "443", { kind: "any" })]);
      const db = sgAdd(S, "sg-0db45678", "db-sg", v.id, [sgRule("MYSQL/Aurora", "3306", { kind: "cidr", v: "10.0.9.0/24" })]);
      addInst(S, { id: "i-0app1a2b3c", name: "app-1", subnet: pr.id, sg: app.id });
      S.rds.dbs.push({ id: "app-db", engine: "MySQL", tmpl: "prod", depl: "multi-inst", cls: "db.m7g.large", vpc: v.id, group: "app-db-subnets", pub: false, sg: db.id, backup: 7, replicaOf: null, r: TOKYO });
      return S;
    },
    checks: (S) => {
      const app = byName(S.vpc.sgs, "app-sg"), db = byName(S.vpc.sgs, "db-sg"); const d = S.rds.dbs.find((x) => x.id === "app-db");
      const sgT = T.act("sg-inbound", "inb", "sg-inbound", db?.id, "vpc:sgs", "vpc");
      return [
        C(allowsFromSg(db, 3306, app), "db-sg：3306 を app-sg から許可", "l-sc3", "db-sg の 3306 は、古い IP 範囲（10.0.9.0/24）からだけの許可で、今の app-1 の IP はそこに含まれません。送信元に app-sg を指定すれば、app-sg が付いたサーバーからだけ受けられ、台数が増減しても直す必要がありません。", "db-sg を選び「インバウンドルールを編集」。MYSQL/Aurora の「ソースの種類」をセキュリティグループにして app-sg を選びます。", sgT),
        C(!!db && !db.inb.some((r) => r.src.kind === "cidr" || r.src.kind === "myip"), "db-sg に、IP アドレス（CIDR）での許可が残っていない", "l-sc3", "古い CIDR の行を残すと、その範囲の別のサーバーからも接続できてしまいます。使っていないルールは消します。IP 範囲を広げて「とりあえず通す」のも避けます。", "10.0.9.0/24 の行を削除します。", sgT),
        C(!!db && !openAny(db), "db-sg を 0.0.0.0/0 に開けていない", "l-sc3", "DB を全世界に開けると、パスワードへの総当たりなど攻撃の対象になります。接続元はアプリのセキュリティグループだけにします。", "db-sg の送信元は、app-sg の 3306 の1行だけにします。", sgT),
        C(!!d && !d.pub, "app-db は、パブリックアクセスなしのまま", "l-rs6", "「つながらないから」と DB をパブリックにするのは、根本の解決ではなく、リスクを増やすだけです。VPC の中のアプリからなら、パブリックでなくてもつながります。", "データベース app-db の詳細で、パブリックアクセスが「なし」のままかを確かめます。", [`.aw-row[data-id="app-db"]`, `[data-page="rds:dbs"]`, `[data-svc="rds"]`]),
      ];
    },
  },
  /* 16 --------------------------------------------------------------- */
  {
    id: "a16", cat: "アプリ連携", level: "実務", type: "fix",
    practice: "Lambda を VPC に入れると、パブリック IP が付かないため、インターネットへは NAT ゲートウェイ経由になります。タイムアウトの原因が「待ち時間の設定」と「通信できない」のどちらかも、ログで切り分けます。",
    points: ["VPC 内の Lambda は、パブリックサブネットに置いても、インターネットへは出られない", "プライベートサブネット + NAT ゲートウェイ（パブリックサブネットに置く）で外へ出る", "S3 や DynamoDB だけならゲートウェイエンドポイントでも届く（NAT 不要）", "Lambda のタイムアウトは、処理にかかる時間より長くする"],
    svc: ["lambda", "vpc"], app: "Lambda", title: "Lambda がタイムアウトする：VPC と NAT",
    symptom: "レポート作成関数 report-fn が、毎回「Task timed out after 3.00 seconds」で失敗します。この関数は、社内の DB に接続するため VPC に入れてあり、外部の為替 API も呼びます（応答まで最大約10秒かかります）。",
    goal: "report-fn を VPC の中に置いたまま、外部の API に届くようにし、処理が終わるまで待てる設定にします。",
    req: ["関数は VPC の中のプライベートサブネットに置いたまま", "関数のサブネットの 0.0.0.0/0 が、パブリックサブネットにある NAT ゲートウェイを向く", "タイムアウトを 15 秒以上にする（外部 API の応答が最大約 10 秒のため）"],
    steps: ["まず調べる：関数 report-fn の詳細で、VPC・サブネット・タイムアウト、最近の実行ログを見る", "関数が置かれたサブネットに効いているルートテーブルに、インターネットへの経路があるかを確かめる", "直す：ルートテーブルの「ルートを編集」、関数の「設定を編集」", "上の「採点する」を押す"],
    note: "VPC（app-vpc）には、パブリックサブネットに作った NAT ゲートウェイがあります。ログに「timed out」とあっても、タイムアウトの値が短いだけの場合と、通信できない場合の両方がありえます。",
    lessons: ["l-rs2", "l-sc3"],
    seed: () => {
      const S = emptyState(); const { v, pr, prc } = baseNet(S, { twoAz: true, nat: true });
      addRole(S, "report-fn-role", { kind: "service", svc: "Lambda" }, ["AWSLambdaBasicExecutionRole"], "report-fn の実行ロール");
      const priv = S.vpc.rtbs.find((t) => t.name === "private-rt"); priv.routes = priv.routes.filter((x) => x.dest !== "0.0.0.0/0");
      const lsg = sgAdd(S, "sg-0lam1111", "lambda-sg", v.id, []);
      S.lambda.fns.push({ name: "report-fn", runtime: "Python 3.13", role: "report-fn-role", timeout: "3", mem: "128", env: "", vpc: v.id, subnets: [pr.id, prc.id], sg: lsg.id, ext: 10, desc: "外部の為替 API を呼んでレポートを作る関数（応答まで最大約10秒）", r: TOKYO });
      return S;
    },
    checks: (S) => {
      const f = S.lambda.fns.find((x) => x.name === "report-fn"); const priv = S.vpc.rtbs.find((t) => t.name === "private-rt");
      const subs = (f?.subnets || []).map((id) => S.vpc.subnets.find((s) => s.id === id)).filter(Boolean);
      return [
        C(!!f && f.subnets.length > 0 && fnNetOk(S, f), "関数のサブネットの 0.0.0.0/0 が、パブリックサブネットの NAT ゲートウェイを向いている", "l-sc3", "関数が置かれたプライベートサブネットのルートテーブルに、インターネットへの経路（0.0.0.0/0）がありません。VPC 内の Lambda は、NAT ゲートウェイを通さないと外部の API に届かず、待っているうちにタイムアウトします。", "ルートテーブル private-rt を選び、「ルートを編集」で 0.0.0.0/0、ターゲットに NAT ゲートウェイを追加します。", T.act("rtb-routes", "routes", "rtb-routes", priv?.id, "vpc:rtbs", "vpc")),
        C(!!f && f.subnets.length > 0, "関数は VPC の中に置いたまま", "l-rs2", "VPC の設定を外せばインターネットへは出られますが、要件の「社内の DB に接続する」ができなくなります。VPC の中のまま、通信の出口を作って直します。", "関数の「設定を編集」で、VPC・サブネット・セキュリティグループを残します。", T.act("fn-create", "vpc", "fn-edit", f?.name, "lambda:fns", "lambda")),
        C(subs.length > 0 && subs.every((s) => !isPublicSubnet(S, s)), "関数はプライベートサブネットに置いている", "l-rs2", "Lambda の関数には、パブリック IP が付きません。パブリックサブネットに置いても、インターネットゲートウェイ経由では出られないので、効果がありません。NAT ゲートウェイ経由で出ます。", "関数のサブネットは private-a・private-c のままにします。", T.act("fn-create", "subnets", "fn-edit", f?.name, "lambda:fns", "lambda")),
        C(!!f && Number(f.timeout) >= 15, "タイムアウトが 15 秒以上", "l-rs2", "外部 API の応答に最大約 10 秒かかるのに、タイムアウトが 3 秒では、通信が通っても途中で打ち切られます。処理にかかる時間に余裕を持たせて長くします。", "関数の「設定を編集」で、タイムアウトを 15（秒）以上にします。", T.act("fn-create", "timeout", "fn-edit", f?.name, "lambda:fns", "lambda")),
      ];
    },
  },
  /* 17 --------------------------------------------------------------- */
  {
    id: "a17", cat: "配信", level: "実務", type: "fix",
    practice: "CloudFront から S3 を配信するとき、バケットは公開せず、CloudFront にだけ読み取りを許可します（OAC）。ディストリビューションを作り直したら、バケットポリシーの参照先も更新します。",
    points: ["OAC（Origin Access Control）：CloudFront だけが S3 を読めるようにする仕組み（旧 OAI の後継）", "バケットポリシーのプリンシパルは cloudfront.amazonaws.com、条件はディストリビューションの ARN", "ディストリビューションを作り直すと ID が変わり、古い ID の許可は無効になる", "ブロックパブリックアクセスは ON のまま"],
    svc: ["cf", "s3"], app: "CloudFront", title: "CloudFront から S3 が 403 になる",
    symptom: "ディストリビューションの URL（https://d1newnew1111.cloudfront.net/index.html）を開くと、「AccessDenied（403）」になります。S3 のバケットは、公開しない設定です。先週、ディストリビューションを作り直しました。",
    goal: "S3 のバケットは公開しないまま、CloudFront 経由でだけサイトが表示されるように直します。",
    req: ["ディストリビューションのオリジンアクセスを OAC にする", "バケットポリシーで、このディストリビューションに s3:GetObject を許可する", "存在しない（古い）ディストリビューションへの許可を、バケットポリシーに残さない", "ブロックパブリックアクセスは ON のまま。全員（*）への許可を足さない"],
    steps: ["まず調べる：ディストリビューションの詳細で、オリジンとオリジンアクセス、動作確認の結果を見る", "S3 のバケットの詳細で、バケットポリシーのプリンシパルを確かめる（今のディストリビューションの ID と同じか）", "直す：ディストリビューションの「オリジンアクセスを編集」、バケットの「バケットポリシーを編集」", "上の「採点する」を押す"],
    note: "新しいディストリビューションの ID は E1NEWNEWNEW11 です。バケット site-assets-xyz は、ブロックパブリックアクセス ON で、公開していません。",
    lessons: ["l-pf4", "l-sc5"],
    seed: () => {
      const S = emptyState();
      addBucket(S, "site-assets-xyz", { policy: [{ eff: "Allow", pr: "cf:E2OLDOLDOLD00", act: "s3:GetObject" }] });
      S.cf.dists.push({ id: "E1NEWNEWNEW11", domain: "d1newnew1111.cloudfront.net", origin: "site-assets-xyz", oac: "public", viewer: "redirect", root: "index.html" });
      return S;
    },
    checks: (S) => {
      const d = cfOf(S, "E1NEWNEWNEW11"); const b = S.s3.buckets.find((x) => x.name === "site-assets-xyz"); const pol = b?.policy || [];
      const bT = T.act("s3-policy", "st", "s3-policy", b?.name, "s3:buckets", "s3");
      return [
        C(d?.oac === "oac", "ディストリビューションのオリジンアクセスが OAC", "l-pf4", "オリジンアクセスが「パブリック」のままで、CloudFront は、署名なしの通常のアクセスで S3 を読みに行きます。バケットは非公開なので拒否されます。OAC にすると、CloudFront が署名つきでバケットを読みます。", "ディストリビューションを選び「オリジンアクセスを編集」。Origin access control settings（推奨）を選びます。", T.act("cf-origin", "oac", "cf-origin", d?.id, "cf:dists", "cf")),
        C(pol.some((p) => p.eff === "Allow" && p.pr === "cf:E1NEWNEWNEW11" && GET_OK(p)), "バケットポリシー：このディストリビューションに GetObject を許可", "l-sc5", "バケットポリシーの許可は、古いディストリビューション（E2OLD…）向けのままです。OAC を使うときは、バケット側のポリシーで、このディストリビューションに読み取りを許可します。", "S3 → site-assets-xyz →「バケットポリシーを編集」。プリンシパルに今のディストリビューション E1NEWNEWNEW11、アクション s3:GetObject の Allow を追加します。", bT),
        C(pol.every((p) => !p.pr.startsWith("cf:") || !!cfOf(S, p.pr.slice(3))), "存在しないディストリビューションへの許可が残っていない", "l-sc5", "古いディストリビューションへの許可は、もう使いません。残すと、将来 ID が再利用されるなど、意図しない許可の元になります。使わない許可は消します。", "プリンシパルが E2OLD… の行を削除します。", bT),
        C(!!b?.bpa && !pol.some((p) => p.eff === "Allow" && p.pr === "*"), "バケットは非公開のまま（ブロックパブリックアクセス ON・全員への許可なし）", "l-sc5", "バケットを公開すれば表示はされますが、CloudFront を通さずに、S3 の URL から直接誰でも見られるようになります。OAC を使えば、公開せずに済みます。", "ブロックパブリックアクセスは ON のまま。「全員（*）」の許可を足しません。", bT),
        C(!!d && cfStatus(S, d).ok, "動作確認：ディストリビューションの URL が 200 OK になる", "l-pf4", "OAC の設定とバケットポリシーの両方がそろうと表示できます。ディストリビューションの詳細の「動作確認」で結果を確かめます。", "ディストリビューションの詳細の「動作確認（練習）」を見ます。", [`.aw-row[data-id="E1NEWNEWNEW11"]`, `[data-page="cf:dists"]`, `[data-svc="cf"]`]),
      ];
    },
  },
  /* 18 --------------------------------------------------------------- */
  {
    id: "a18", cat: "コンピューティング", level: "実務", type: "fix",
    practice: "「アクセスが増えたのに台数が増えない」は、Auto Scaling グループの「最大容量」と「スケーリングポリシー」を最初に見ます。台数の増減を人手でなく指標に任せるのが、水平スケールの要です。",
    points: ["最大容量が現在の台数と同じなら、それ以上は増えない", "スケーリングポリシーがなければ、自動では台数が変わらない（ヘルスチェックでの入れ替えは別）", "ターゲット追跡：目標値（CPU 50 など）に近づくよう、台数を自動で増減", "最小容量は、複数 AZ に1台ずつ置ける数にする"],
    svc: ["ec2", "cw"], app: "EC2", title: "Auto Scaling が増えない",
    symptom: "キャンペーンでアクセスが増え、Web サーバーの CPU が 90% 近くで張りついています。それなのに、Auto Scaling グループ web-asg の台数は、ずっと 2 台のままです。",
    goal: "負荷に応じて自動で台数が増減するように、web-asg を直します。",
    req: ["最大容量を 4 にする（現在の台数 2 より大きく）", "スケーリング：ターゲット追跡（平均 CPU 使用率、ターゲット値 50）", "最小容量 2・希望する容量 2 は変えない（台数は手で増やさず、自動に任せる）"],
    steps: ["まず調べる：Auto Scaling グループの一覧で、希望 / 最小 / 最大を見る", "詳細で、動的スケーリングポリシーがあるかを確かめる", "直す：Auto Scaling グループの「グループの詳細を編集」", "上の「採点する」を押す"],
    note: "web-asg は2つの AZ のプライベートサブネットで動いていて、web-tg にアタッチ済みです。",
    lessons: ["l-rs4"],
    seed: () => {
      const S = emptyState(); const { v, pr, prc } = baseNet(S, { twoAz: true, nat: true });
      const web = sgAdd(S, "sg-0web1234", "web-sg", v.id, [sgRule("HTTP", "80", { kind: "any" })]);
      S.ec2.lts.push({ id: "lt-0abc9876", name: "web-template", ver: 1, ami: "Amazon Linux 2023 AMI", type: "t3.micro", key: "", sg: web.id, subnet: "", profile: "", ud: "", r: TOKYO });
      S.ec2.tgs.push({ name: "web-tg", ttype: "instance", proto: "HTTP", port: "80", vpc: v.id, hc: "/", r: TOKYO });
      S.ec2.asgs.push({ name: "web-asg", lt: "lt-0abc9876", vpc: v.id, subnets: [pr.id, prc.id], tg: "web-tg", elbhc: true, des: "2", min: "2", max: "2", policy: null, r: TOKYO });
      return S;
    },
    checks: (S) => {
      const a = S.ec2.asgs.find((x) => x.name === "web-asg"); const aT = T.act("asg-create", "des", "asg-edit", a?.name, "ec2:asgs", "ec2");
      return [
        C(!!a && +a.max === 4, "最大容量が 4", "l-rs4", "最大容量が 2 のままだと、希望する容量も 2 なので、それ以上は増やせません。スケーリングポリシーがあっても、最大を超えて起動することはありません。", "「グループの詳細を編集」で、希望する最大容量を 4 にします。", aT),
        C(a?.policy?.kind === "target" && a.policy.metric === "cpu" && String(a.policy.target).trim() === "50", "ターゲット追跡（平均 CPU 使用率 50）", "l-rs4", "スケーリングポリシーがないため、CPU が高くても台数は変わりません。ターゲット追跡なら、CPU が目標値（50）に近づくように、自動で台数を増減します。", "「グループの詳細を編集」の自動スケーリングで、ターゲット追跡スケーリングポリシー、メトリクス 平均 CPU 使用率、ターゲット値 50。", aT),
        C(!!a && +a.min === 2, "最小容量が 2 のまま", "l-rs4", "最小は、2つの AZ に1台ずつ置き続けるための下限です。減らすと、片方の AZ が止まったときに耐えられなくなります。", "希望する最小容量は 2 のままにします。", aT),
        C(!!a && +a.des === 2, "希望する容量は 2 のまま（台数は自動に任せる）", "l-rs4", "希望する容量を手で 4 にすれば台数は増えますが、一時しのぎです。負荷が下がっても減らず、負荷がさらに上がっても自動では増えません。ポリシーで自動にします。", "希望する容量は 2 のまま、最大容量とポリシーで増減に備えます。", aT),
      ];
    },
  },
  /* 19 --------------------------------------------------------------- */
  {
    id: "a19", cat: "コスト", level: "実務", type: "fix",
    practice: "予期しない請求の増加は、Cost Explorer で増えたサービスを探し、「使われていないもの」を片付けます。起動しっぱなしのもの・放置された IP やスナップショットが、毎月じわじわと費用になります。",
    points: ["NAT ゲートウェイは、使っていなくても時間あたりの料金がかかる", "Elastic IP は、どこにも関連付けていなくても料金がかかる", "NAT ゲートウェイを削除しても、Elastic IP は自動では解放されない", "EBS スナップショットは、元のボリュームがなくなっても残り、料金がかかり続ける"],
    svc: ["vpc", "ec2"], app: "VPC", title: "コストが急に増えた：使っていないものを片付ける",
    symptom: "今月の請求が、先月の約2倍になりました。Cost Explorer では、「NAT ゲートウェイ」「パブリック IPv4 アドレス」「EBS スナップショット」が増えています。本番は止められません。",
    goal: "本番に影響しないように、使われていないものだけを見つけて片付けます。",
    req: ["経路から使われていない NAT ゲートウェイ（dev-vpc の dev-nat）を削除する。本番の app-nat は残す", "どこにも関連付いていない Elastic IP を、すべて解放する（dev-nat を消したあとの分も）。NAT に付いている本番の IP は残す", "元のボリュームが削除済みで、作成から 90 日以上たったスナップショットを削除する", "本番のボリュームのスナップショットと、90 日未満のものは残す"],
    steps: ["まず調べる：NAT ゲートウェイの一覧と詳細で、どのルートテーブルから使われているか（「経路を向いているルートテーブル」）を見る", "Elastic IP の一覧で、関連付け列が「-」のものを探す", "EC2 → スナップショットの一覧で、ボリュームの状態と作成日を見る", "片付ける：NAT の削除 → Elastic IP の解放 → スナップショットの削除", "上の「採点する」を押す"],
    note: "本番（app-vpc）の NAT は、private-rt の経路から使われています。NAT ゲートウェイを削除したあとは、その Elastic IP が「関連付けなし」になるので、解放し忘れないようにします。",
    lessons: ["l-co1", "l-co4", "l-co2"],
    seed: () => {
      const S = emptyState(); baseNet(S, { nat: true });
      const dv = addVpc(S, { id: "vpc-0dev00001", name: "dev-vpc", cidr: "10.1.0.0/16" }); const dpa = sub(S, dv, "dev-public", "ap-northeast-1a", "10.1.1.0/24");
      S.vpc.igws.push({ id: "igw-0dev00001", name: "dev-igw", vpc: dv.id, r: TOKYO });
      S.vpc.rtbs.push({ id: "rtb-0dev00001", name: "dev-rt", vpc: dv.id, main: false, routes: [{ dest: dv.cidr, target: "local" }, { dest: "0.0.0.0/0", target: "igw-0dev00001" }], assoc: [dpa.id], r: TOKYO });
      S.vpc.eips.push({ id: "eipalloc-0dev00001", ip: "198.51.100.31", r: TOKYO });
      S.vpc.nats.push({ id: "nat-0dev00001", name: "dev-nat", subnet: dpa.id, vpc: dv.id, type: "public", eip: "eipalloc-0dev00001", r: TOKYO });
      S.vpc.eips.push({ id: "eipalloc-0idle0001", ip: "198.51.100.41", r: TOKYO }, { id: "eipalloc-0idle0002", ip: "198.51.100.42", r: TOKYO });
      const sn = (id, desc, vol, gone, days) => S.ec2.snaps.push({ id, desc, vol, volGone: gone, days, r: TOKYO });
      sn("snap-0a1b2c3d01", "prod-db-nightly", "vol-0prod0001", false, 1); sn("snap-0a1b2c3d02", "prod-db-nightly", "vol-0prod0001", false, 8);
      sn("snap-0a1b2c3d03", "old-dev-test", "vol-0dev00009", true, 400); sn("snap-0a1b2c3d04", "old-migration", "vol-0mig00003", true, 250); sn("snap-0a1b2c3d05", "migration-temp", "vol-0mig00004", true, 30);
      return S;
    },
    checks: (S) => {
      const devNat = S.vpc.nats.find((n) => n.name === "dev-nat"); const prod = S.vpc.nats.find((n) => n.name === "app-nat"); const priv = S.vpc.rtbs.find((t) => t.name === "private-rt");
      const idle = S.vpc.eips.filter((e) => !e.inst && !S.vpc.nats.some((n) => n.eip === e.id)); const has = (id) => S.ec2.snaps.some((s) => s.id === id);
      return [
        C(!devNat, "使われていない NAT ゲートウェイ dev-nat を削除した", "l-co4", "dev-nat は、どのルートテーブルの経路からも使われていません。NAT ゲートウェイは、通信がなくても存在するだけで時間あたりの料金がかかります。", "NAT ゲートウェイの一覧で dev-nat を選び、「NAT ゲートウェイを削除」を押します。", devNat ? [`[data-do="delete"][data-for="${devNat.id}"]`, `.aw-row[data-id="${devNat.id}"]`, `[data-page="vpc:nats"]`, `[data-svc="vpc"]`] : []),
        C(!!prod && priv?.routes.some((x) => x.dest === "0.0.0.0/0" && x.target === prod.id), "本番の app-nat と、その経路が残っている", "l-co4", "本番のプライベートサブネットは、app-nat を通ってインターネットに出ています。消すと、本番のサーバーが外に出られなくなります。「使われているか」を、経路から確かめてから消します。", "app-nat と、private-rt の 0.0.0.0/0 → app-nat は、そのまま残します。", [`.aw-row[data-id="${prod?.id}"]`, `[data-page="vpc:nats"]`, `[data-svc="vpc"]`]),
        C(idle.length === 0, "関連付けのない Elastic IP をすべて解放した", "l-co1", "Elastic IP は、使っていなくても料金がかかります。NAT ゲートウェイを削除しても、Elastic IP は自動では解放されず「関連付けなし」で残ります。", "Elastic IP の一覧で、関連付けが「-」の行を選び、「Elastic IP アドレスの解放」を押します（NAT を消した後の分も忘れずに）。", idle[0] ? [`[data-do="delete"][data-for="${idle[0].id}"]`, `.aw-row[data-id="${idle[0].id}"]`, `[data-page="vpc:eips"]`, `[data-svc="vpc"]`] : []),
        C(!!prod && S.vpc.eips.some((e) => e.id === prod.eip), "本番の NAT に付いている Elastic IP は残っている", "l-co4", "NAT ゲートウェイに付いている Elastic IP を解放しようとするとエラーになります。解放してよいのは、関連付けのないものだけです。", "関連付けが NAT の ID になっている行は、触りません。", [`[data-page="vpc:eips"]`, `[data-svc="vpc"]`]),
        C(!has("snap-0a1b2c3d03") && !has("snap-0a1b2c3d04"), "元のボリュームが削除済みで、90 日以上前のスナップショットを削除した", "l-co2", "元のボリュームがすでになく、作成から長くたったスナップショットは、復元に使う見込みがなければ、料金がかかるだけです。", "EC2 → スナップショットで、「ボリュームの状態：削除済み」かつ作成日が 90 日以上前の2つを削除します。", [`.aw-row[data-id="snap-0a1b2c3d03"]`, `[data-page="ec2:snaps"]`, `[data-svc="ec2"]`]),
        C(has("snap-0a1b2c3d01") && has("snap-0a1b2c3d02") && has("snap-0a1b2c3d05"), "本番のスナップショットと、90 日未満のものは残っている", "l-co2", "本番のボリュームのスナップショットは、障害時の復元に使います。元のボリュームが削除済みでも、90 日未満のもの（migration-temp）は、まだ消さずに残す、という条件です。", "削除してよいのは、削除済みボリューム かつ 90 日以上前の2つだけです。", [`[data-page="ec2:snaps"]`, `[data-svc="ec2"]`]),
      ];
    },
  },
  /* 20 --------------------------------------------------------------- */
  {
    id: "a20", cat: "ネットワーク", level: "試験", type: "build",
    practice: "プライベートサブネットから S3 や DynamoDB に大量にアクセスするシステムでは、NAT ゲートウェイを通さず、ゲートウェイエンドポイントで AWS のネットワーク内を通るようにします。NAT の処理量の料金を減らせます。",
    points: ["S3・DynamoDB には「ゲートウェイ型」のエンドポイントが使える（ルートテーブルに経路が入る）", "ゲートウェイエンドポイントは、関連付けたルートテーブルのサブネットだけで有効", "NAT ゲートウェイは、S3 以外のインターネット宛ての通信のために残す", "インターフェイス型は、サブネットに ENI（プライベート IP）を作る PrivateLink（別の用途）"],
    svc: ["vpc", "s3"], app: "VPC", title: "S3 へは NAT を通さない：ゲートウェイエンドポイント",
    goal: "プライベートサブネットのサーバーが S3 にアクセスするとき、NAT ゲートウェイを経由せず、VPC エンドポイントを通るようにします。",
    req: ["エンドポイント：サービス com.amazonaws.ap-northeast-1.s3、タイプ Gateway、VPC app-vpc", "ルートテーブル private-rt に関連付ける（S3 向けの経路が自動で入る）", "private-rt の 0.0.0.0/0 → NAT ゲートウェイは、そのまま残す（S3 以外のため）"],
    steps: ["VPC → エンドポイント →「エンドポイントを作成」", "サービスで S3 の Gateway を選び、VPC と、関連付けるルートテーブルを選ぶ", "ルートテーブルの詳細で、S3 向けの経路ができたことを確かめる", "上の「採点する」を押す"],
    note: "app-vpc（public-a/c・private-a/c・NAT ゲートウェイ）と S3 バケット app-data-xyz は作ってあります。S3 には、ゲートウェイ型とインターフェイス型の2つのエンドポイントがあるので、タイプの選択に注意します。",
    lessons: ["l-sc3", "l-co4"],
    seed: () => { const S = emptyState(); baseNet(S, { twoAz: true, nat: true }); addBucket(S, "app-data-xyz"); return S; },
    checks: (S) => {
      const v = S.vpc.vpcs[0]; const priv = S.vpc.rtbs.find((t) => t.name === "private-rt"); const eps = S.vpc.endpoints.filter((e) => e.vpc === v?.id && e.svcName.endsWith(".s3")); const gw = eps.find((e) => e.kind === "gateway");
      return [
        C(eps.length > 0, "S3 のエンドポイントが app-vpc にある", "l-sc3", "S3 用の VPC エンドポイントがまだありません。このままだと、プライベートサブネットから S3 への通信は、NAT ゲートウェイ経由になります。", "VPC → エンドポイント →「エンドポイントを作成」。サービスは com.amazonaws.ap-northeast-1.s3。", T.form("vpce-create", "svc", "vpc:endpoints", "vpc:endpoints", "vpc")),
        C(!!gw, "エンドポイントのタイプが Gateway", "l-co4", "S3 のインターフェイス型エンドポイントは、サブネットにネットワークインターフェイスを置いて使う別の仕組み（PrivateLink）です。VPC 内のサーバーから S3 だけを使うなら、ゲートウェイ型が、追加の仕組みも少なくて適切です。", "サービスの一覧で、タイプが「Gateway」の S3 を選びます。", T.form("vpce-create", "svc", "vpc:endpoints", "vpc:endpoints", "vpc")),
        C(!!gw && !!priv && gw.rtbs.includes(priv.id) && priv.routes.some((x) => x.target === gw.id), "private-rt に関連付いていて、S3 向けの経路がある", "l-sc3", "ゲートウェイエンドポイントは、関連付けたルートテーブルに経路が入って初めて効きます。private-a/c が使っているルートテーブルに関連付けていないと、S3 への通信は NAT 経由のままです。", "作成画面の「ルートテーブル」で private-rt にチェックします。作ったあとなら、エンドポイントを削除して作り直します。", T.form("vpce-create", "rtbs", "vpc:endpoints", "vpc:endpoints", "vpc")),
        C(!!priv && priv.routes.some((x) => x.dest === "0.0.0.0/0" && x.target.startsWith("nat-")), "private-rt の 0.0.0.0/0 → NAT ゲートウェイは残っている", "l-sc3", "エンドポイントが担当するのは S3 宛ての通信だけです。OS の更新や外部 API など、ほかのインターネット宛ての通信のために、NAT の経路は残します。", "private-rt の 0.0.0.0/0 の行は、消さずにそのままにします。", T.act("rtb-routes", "routes", "rtb-routes", priv?.id, "vpc:rtbs", "vpc")),
      ];
    },
  },
  /* 21 --------------------------------------------------------------- */
  {
    id: "a21", cat: "配信", level: "試験", type: "build",
    practice: "静的サイトや画像配信の定番構成です。S3 は公開せず、CloudFront だけに読ませる（OAC）ことで、世界中に速く、安全に配信できます。HTTPS へのリダイレクトも、CloudFront 側で設定します。",
    points: ["CloudFront：エッジのキャッシュで、世界中のユーザーへ低遅延で配信", "OAC：CloudFront だけが S3 を読める。S3 の静的ウェブサイトホスティングの公開設定は不要", "バケットポリシーで、ディストリビューションの ARN を条件に、GetObject だけを許可", "ビューワープロトコルポリシー：HTTP を HTTPS にリダイレクト"],
    svc: ["s3", "cf"], app: "CloudFront", title: "S3 + CloudFront（OAC）で静的サイト",
    goal: "S3 の静的ファイルを、バケットを公開せずに、CloudFront 経由で HTTPS で配信するサイトを作ります。",
    req: ["ディストリビューション：オリジン site-assets-xyz（S3）、オリジンアクセス OAC（Origin access control settings）", "ビューワープロトコルポリシー：Redirect HTTP to HTTPS、デフォルトルートオブジェクト：index.html", "バケットポリシー：このディストリビューションにだけ、s3:GetObject を許可", "バケットは非公開のまま（ブロックパブリックアクセス ON・全員への許可なし）"],
    steps: ["CloudFront →「ディストリビューションを作成」（オリジン・オリジンアクセス・ビューワーの設定）", "S3 → バケット site-assets-xyz →「バケットポリシーを編集」で、作ったディストリビューションを許可", "上の「採点する」を押す"],
    note: "バケット site-assets-xyz は、index.html などをアップロード済み（ブロックパブリックアクセス ON）という想定です。実際のコンソールでは、OAC を選ぶと、バケットポリシーの文面（コピー用）が表示されます。",
    lessons: ["l-pf4", "l-sc5"],
    seed: () => { const S = emptyState(); addBucket(S, "site-assets-xyz"); return S; },
    checks: (S) => {
      const d = S.cf.dists.find((x) => x.origin === "site-assets-xyz"); const b = S.s3.buckets.find((x) => x.name === "site-assets-xyz"); const pol = b?.policy || [];
      const dT = (f) => d ? T.act("cf-origin", "oac", "cf-origin", d.id, "cf:dists", "cf") : T.form("cf-create", f, "cf:dists", "cf:dists", "cf"); const bT = T.act("s3-policy", "st", "s3-policy", b?.name, "s3:buckets", "s3");
      return [
        C(!!d, "ディストリビューション（オリジン site-assets-xyz）がある", "l-pf4", "ディストリビューションがまだありません。CloudFront は、オリジン（配信元）を指定してディストリビューションを作ります。", "CloudFront の左メニュー「ディストリビューション」→「ディストリビューションを作成」。オリジンのドメインに site-assets-xyz を選びます。", T.form("cf-create", "origin", "cf:dists", "cf:dists", "cf")),
        C(d?.oac === "oac", "オリジンアクセスが OAC", "l-pf4", "「パブリック」だと、バケットを公開しないと読めません。OAC を選ぶと、CloudFront だけがバケットを読めます（古い OAI は、現在は OAC が推奨）。", "オリジンアクセスで「Origin access control settings（推奨）」を選びます。", dT("oacm")),
        C(d?.viewer === "redirect", "ビューワープロトコルポリシーが Redirect HTTP to HTTPS", "l-pf4", "HTTP のまま配信すると、通信が暗号化されません。HTTP のアクセスを HTTPS へ自動で転送（リダイレクト）します。", "ビューワープロトコルポリシーで「Redirect HTTP to HTTPS」を選びます。", T.form("cf-create", "viewer", "cf:dists", "cf:dists", "cf")),
        C(d?.root === "index.html", "デフォルトルートオブジェクトが index.html", "l-pf4", "デフォルトルートオブジェクトがないと、https://ドメイン/ だけを開いたときに、ファイル名がなくて表示できません。", "デフォルトルートオブジェクトに index.html と入れます。", T.form("cf-create", "root", "cf:dists", "cf:dists", "cf")),
        C(!!d && pol.some((p) => p.eff === "Allow" && p.pr === `cf:${d.id}` && p.act === "s3:GetObject"), "バケットポリシー：このディストリビューションに s3:GetObject を許可", "l-sc5", "OAC を使っても、バケット側のポリシーで CloudFront に読み取りを許可しないと、403 になります。許可するのは読み取り（GetObject）だけで十分です。", "S3 → site-assets-xyz →「バケットポリシーを編集」。プリンシパルにこのディストリビューション、アクション s3:GetObject の Allow。", bT),
        C(!!b?.bpa && !pol.some((p) => p.pr === "*" && p.eff === "Allow"), "バケットは非公開のまま（ブロックパブリックアクセス ON・全員への許可なし）", "l-sc5", "全員（*）に許可すると、CloudFront を通さず S3 の URL から直接読まれます。OAC なら、バケットを公開する必要がありません。", "ブロックパブリックアクセスは ON のまま。「全員（*）」の許可は足しません。", bT),
      ];
    },
  },
  /* 22 --------------------------------------------------------------- */
  {
    id: "a22", cat: "可用性・DR", level: "試験", type: "build",
    practice: "メインのサイトが止まったら、別リージョンの待機サイトへ DNS で自動的に切り替える、基本的な災害対策です。切り替えの判断は、ヘルスチェックの結果で決まります。",
    points: ["フェイルオーバー：プライマリが正常ならプライマリ、異常ならセカンダリに答える", "プライマリには、ヘルスチェックを関連付ける（異常を検知できるように）", "同じ名前・タイプのレコードは、「レコード ID（識別子）」で区別する", "TTL が長いと、切り替わったことが利用者に伝わるのが遅れる"],
    svc: ["r53"], app: "Route 53", title: "Route 53 のフェイルオーバーとヘルスチェック",
    goal: "www.example.com を、東京のサーバー（プライマリ）に向け、東京が応答しなくなったら大阪のサーバー（セカンダリ）へ自動で切り替わるようにします。",
    req: ["ヘルスチェック primary-hc：プロトコル HTTP、エンドポイント 192.0.2.10、パス /health", "レコード www.example.com（A）：プライマリ、値 192.0.2.10、レコード ID tokyo、primary-hc を関連付け", "レコード www.example.com（A）：セカンダリ、値 198.51.100.20、レコード ID osaka", "ルーティングポリシーはフェイルオーバー。TTL は 60 秒以下（練習の入力値）"],
    steps: ["Route 53 → ヘルスチェック →「ヘルスチェックを作成」", "ホストゾーン example.com を選び、「レコードを作成」を2回（プライマリ・セカンダリ）", "上の「採点する」を押す"],
    note: "ホストゾーン example.com は作ってあります（NS・SOA レコードは最初からあります）。東京のサーバーが 192.0.2.10、大阪のサーバーが 198.51.100.20 の想定です。",
    lessons: ["l-rs5"],
    seed: () => {
      const S = emptyState();
      S.r53.zones.push({ id: "Z0123456789EXAMPLE", name: "example.com", recs: [{ name: "example.com", type: "NS", value: "ns-1.awsdns-01.org 他3件", policy: "simple", ttl: "172800", sid: "", fo: "", hc: "", wt: "" }, { name: "example.com", type: "SOA", value: "ns-1.awsdns-01.org awsdns-hostmaster…", policy: "simple", ttl: "900", sid: "", fo: "", hc: "", wt: "" }] });
      return S;
    },
    checks: (S) => {
      const z = S.r53.zones[0]; const hc = S.r53.hcs.find((h) => h.name === "primary-hc"); const rs = (z?.recs || []).filter((r) => r.name === "www.example.com" && r.type === "A");
      const pri = rs.find((r) => r.fo === "primary"), sec = rs.find((r) => r.fo === "secondary"); const rT = (f) => z ? T.act("r53-record", f, "r53-record", z.id, "r53:zones", "r53") : [];
      return [
        C(!!hc && hc.proto === "HTTP" && hc.ep.trim() === "192.0.2.10" && hc.path === "/health", "ヘルスチェック primary-hc（HTTP・192.0.2.10・/health）", "l-rs5", "ヘルスチェックがないと、Route 53 は東京が止まったことを検知できず、切り替えられません。プロトコル・エンドポイント・パスが要件と違うときは、削除して作り直します。", "Route 53 → ヘルスチェック →「ヘルスチェックを作成」。名前 primary-hc、HTTP、IP アドレス 192.0.2.10、パス /health。", T.form("r53-hc", "ep", "r53:hcs", "r53:hcs", "r53")),
        C(!!pri && pri.policy === "failover" && pri.value.trim() === "192.0.2.10", "www.example.com（A）：フェイルオーバーのプライマリ（192.0.2.10）", "l-rs5", "プライマリのレコードがないか、ルーティングポリシーが「フェイルオーバー」ではありません。加重・レイテンシーは、別の目的（割合の調整・近いリージョンへの誘導）で、障害時の切り替えのためのものではありません。", "ホストゾーンを選び「レコードを作成」。ルーティングポリシー フェイルオーバー、レコードタイプ プライマリ、値 192.0.2.10。", rT("policy")),
        C(!!pri && !!hc && pri.hc === hc.id, "プライマリに primary-hc が関連付いている", "l-rs5", "ヘルスチェックを関連付けないと、Route 53 は「いつも正常」と見なし、プライマリが止まってもセカンダリに切り替えません。", "プライマリのレコードの「ヘルスチェック ID」に primary-hc を選びます。", rT("hc")),
        C(!!sec && sec.policy === "failover" && sec.value.trim() === "198.51.100.20", "www.example.com（A）：フェイルオーバーのセカンダリ（198.51.100.20）", "l-rs5", "セカンダリのレコードがありません。プライマリが異常のとき、この値が答えとして返ります。", "もう一度「レコードを作成」。フェイルオーバー、レコードタイプ セカンダリ、値 198.51.100.20。", rT("fo")),
        C(!!pri && !!sec && !!pri.sid && !!sec.sid && pri.sid !== sec.sid, "2つのレコードの「レコード ID」が設定され、重ならない", "l-rs5", "同じ名前・同じタイプのレコードを複数作るには、レコード ID（識別子）で区別します。たとえば tokyo と osaka のように、違う名前をつけます。", "プライマリのレコード ID を tokyo、セカンダリを osaka にします。", rT("sid")),
        C(!!pri && !!sec && Number(pri.ttl) <= 60 && Number(sec.ttl) <= 60, "TTL が 60 秒以下", "l-rs5", "TTL は、DNS の答えをキャッシュしておく時間です。長いと、切り替わった後も、利用者の側に古い（止まった）答えが残ってしまいます。", "TTL を 60（秒）以下にします。", rT("ttl")),
      ];
    },
  },
  /* 23 --------------------------------------------------------------- */
  {
    id: "a23", cat: "アプリ連携", level: "実務", type: "build",
    practice: "サーバーを持たないバックエンドの基本形です。注文のような API を、API Gateway・Lambda・DynamoDB で作ると、アクセスの増減に自動で合わせられ、運用の手間も少なくなります。",
    points: ["DynamoDB：オンデマンドは、アクセスが予測しにくいときに向く（プロビジョンドは、安定したアクセス向け）", "ポイントインタイムリカバリ（PITR）：過去の任意の時点に戻せる", "Lambda の実行ロールには、必要なテーブルの必要な操作だけを許可（最小特権）", "HTTP API：シンプルで低コスト。REST API は、使用量プラン・API キー・キャッシュなどが必要なとき"],
    svc: ["ddb", "iam", "lambda", "apigw"], app: "API Gateway", title: "API Gateway + Lambda + DynamoDB",
    goal: "注文を受け取って保存する、サーバーレスな API を作ります。DB はアクセス量を気にしないオンデマンドで、障害に備えて復元できるようにします。",
    req: ["DynamoDB テーブル orders：パーティションキー orderId（文字列）、容量モード オンデマンド、ポイントインタイムリカバリ 有効", "ロール orders-fn-role に、orders テーブルだけに読み書きを許可するポリシー orders-table-rw を付ける（DynamoDB のフルアクセスは付けない）", "Lambda 関数 orders-fn：実行ロール orders-fn-role、環境変数 TABLE_NAME に orders", "API orders-api：タイプ HTTP API、ルート POST /orders と GET /orders/{id} を orders-fn に、認可は IAM"],
    steps: ["DynamoDB →「テーブルの作成」", "IAM → ロール → orders-fn-role の「許可を管理」", "Lambda →「関数を作成」", "API Gateway →「API を作成」（ルートを2つ）", "上の「採点する」を押す"],
    note: "ロール orders-fn-role（Lambda 用・基本の実行権限つき）は作ってあります。ポリシー orders-table-rw は、orders テーブルへの GetItem・PutItem だけを許可する、この練習用のカスタマー管理ポリシーです。",
    lessons: ["l-rs2", "l-pf3", "l-sc1"],
    seed: () => { const S = emptyState(); addRole(S, "orders-fn-role", { kind: "service", svc: "Lambda" }, ["AWSLambdaBasicExecutionRole"], "orders-fn の実行ロール"); return S; },
    checks: (S) => {
      const t = S.ddb.tables.find((x) => x.name === "orders"); const r = byName(S.iam.roles, "orders-fn-role"); const f = S.lambda.fns.find((x) => x.name === "orders-fn"); const a = S.apigw.apis.find((x) => x.name === "orders-api");
      const hasR = (m, p) => !!a?.routes.some((x) => x.method === m && x.path.trim() === p && x.fn === "orders-fn"); const tT = (fl) => T.form("ddb-create", fl, "ddb:tables", "ddb:tables", "ddb");
      return [
        C(!!t && t.pk === "orderId" && t.pkt === "S", "テーブル orders（パーティションキー orderId・文字列）", "l-pf3", "テーブルがないか、パーティションキーの名前・型が要件と違います。パーティションキーは、データを分散して保存する単位で、後から変えられません。", "DynamoDB →「テーブルの作成」。テーブル名 orders、パーティションキー orderId、型 文字列。", tT("pk")),
        C(t?.mode === "ondemand", "容量モードがオンデマンド", "l-pf3", "注文数の増減が予測できないので、読み書きの量に合わせて自動で課金・拡張される「オンデマンド」にします。プロビジョンドは、事前に容量を決める方式です。", "容量モードで「オンデマンド」を選びます。", tT("mode")),
        C(!!t?.pitr, "ポイントインタイムリカバリが有効", "l-rs6", "PITR を有効にすると、誤って消したり書き換えたりしても、過去の任意の時点（直近の一定期間）にテーブルを復元できます。", "「ポイントインタイムリカバリ（PITR）を有効にする」にチェックします。", tT("pitr")),
        C(!!r?.policies.includes("orders-table-rw"), "orders-fn-role に orders-table-rw が付いている", "l-sc1", "ロールに DynamoDB を使う権限がなく、Lambda からテーブルを読み書きできません（AccessDenied になります）。", "IAM → ロール → orders-fn-role →「許可を管理」で orders-table-rw にチェックします。", T.act("iam-attach", "pol", "iam-attach", r?.name, "iam:roles", "iam")),
        C(!!r && !r.policies.some((p) => BROAD_POL.includes(p)), "DynamoDB のフルアクセスなど、強い権限を付けていない", "l-sc1", "AmazonDynamoDBFullAccess は、すべてのテーブルに対するすべての操作を許可します。関数が使うのは orders テーブルだけなので、最小特権に反します。", "付けるのは orders-table-rw だけにします。", T.act("iam-attach", "pol", "iam-attach", r?.name, "iam:roles", "iam")),
        C(!!f && f.role === "orders-fn-role" && f.env.trim() === "orders", "Lambda orders-fn（ロール orders-fn-role・環境変数 TABLE_NAME=orders）", "l-rs2", "関数がないか、実行ロール・環境変数が要件と違います。実行ロールは、関数が AWS のほかのサービスを使うときの権限です。", "Lambda →「関数を作成」。名前 orders-fn、実行ロール orders-fn-role、環境変数 TABLE_NAME に orders。", T.form("fn-create", "role", "lambda:fns", "lambda:fns", "lambda")),
        C(a?.kind === "http" && hasR("POST", "/orders") && hasR("GET", "/orders/{id}"), "API orders-api（HTTP API）：POST /orders と GET /orders/{id} → orders-fn", "l-rs2", "API がないか、タイプ・ルート・統合先が要件と違います。HTTP API は、シンプルなプロキシ統合を、低コストで作るときの選択です（REST API は、使用量プランやキャッシュなどが必要なとき）。", "API Gateway →「API を作成」。HTTP API、名前 orders-api、ルートを2つ追加して、それぞれ orders-fn を選びます。", T.form("api-create", "kind", "apigw:apis", "apigw:apis", "apigw")),
        C(a?.auth === "iam", "認可が IAM", "l-sc1", "認可なしの API は、URL を知っていれば、誰でも呼べてしまいます。社内システムから呼ぶ API は、IAM 認可で、呼ぶ側の IAM の権限を確かめます。", "「認可」で「IAM 認可」を選びます。", T.form("api-create", "auth", "apigw:apis", "apigw:apis", "apigw")),
      ];
    },
  },
  /* 24 --------------------------------------------------------------- */
  {
    id: "a24", cat: "アプリ連携", level: "実務", type: "build",
    practice: "注文の処理など、時間のかかる処理をキューで受けて、ワーカーが順に処理します。処理に失敗し続けるメッセージを、デッドレターキューに分けて、あとで調べられるようにするのが運用の定番です。",
    points: ["SQS で、ピーク時の負荷をならす（疎結合）", "可視性タイムアウト：受信したメッセージが、ほかのワーカーに見えなくなる時間。処理時間より長くする", "ロングポーリング：受信待機時間を設定して、空の受信を減らす", "デッドレターキューは、元のキューと同じタイプ（標準なら標準）にする"],
    svc: ["sqs"], app: "SQS", title: "SQS とデッドレターキュー",
    goal: "注文メッセージを受けるキューを作り、何度処理しても失敗するメッセージを、別のキューへ退避させます。",
    req: ["デッドレターキュー orders-dlq：標準キュー", "キュー orders-queue：標準キュー、可視性タイムアウト 90 秒（処理に最大 60 秒かかるため）、受信メッセージの待機時間 20 秒（ロングポーリング）", "orders-queue のデッドレターキュー：orders-dlq、最大受信数 3"],
    steps: ["SQS →「キューを作成」で orders-dlq（先に作る）", "もう一度「キューを作成」で orders-queue（デッドレターキューの設定を有効にする）", "上の「採点する」を押す"],
    note: "デッドレターキューは、先に作っておかないと、元のキューの設定で選べません。FIFO キューは、順序と重複排除が必要なときの選択で、この練習では標準キューを使います。",
    lessons: ["l-rs1"],
    seed: () => emptyState(),
    checks: (S) => {
      const d = S.sqs.queues.find((q) => q.name === "orders-dlq"); const q = S.sqs.queues.find((x) => x.name === "orders-queue"); const qT = (f) => q ? T.act("sqs-create", f, "sqs-edit", "orders-queue", "sqs:queues", "sqs") : T.form("sqs-create", f, "sqs:queues", "sqs:queues", "sqs");
      return [
        C(!!d && d.type === "standard", "デッドレターキュー orders-dlq（標準）がある", "l-rs1", "DLQ がないか、タイプが元のキューと合いません。デッドレターキューは、元のキューと同じタイプ（標準なら標準、FIFO なら FIFO）でなければなりません。", "SQS →「キューを作成」。タイプ 標準、名前 orders-dlq。", T.form("sqs-create", "name", "sqs:queues", "sqs:queues", "sqs")),
        C(q?.type === "standard", "orders-queue が標準キュー", "l-rs1", "要件に、順序の保証や重複排除はありません。FIFO は順序を守る代わりに、標準より扱いの制約が多くなります。", "タイプで「標準」を選びます。", T.form("sqs-create", "type", "sqs:queues", "sqs:queues", "sqs")),
        C(!!q && Number(q.vt) === 90, "可視性タイムアウトが 90 秒", "l-rs1", "処理に最大 60 秒かかるのに、可視性タイムアウトが短い（標準の 30 秒など）と、処理の途中でメッセージがほかのワーカーにも見えてしまい、二重に処理されます。処理時間より長くします。", "可視性タイムアウトを 90 秒にします。", qT("vt")),
        C(!!q && Number(q.wait) === 20, "受信メッセージの待機時間が 20 秒（ロングポーリング）", "l-rs1", "待機時間が 0 だと、空でもすぐ返事が返るショートポーリングで、空の受信リクエストが増えます。20 秒にすると、メッセージが来るまで待つので、リクエスト数を減らせます。", "受信メッセージの待機時間を 20 秒にします。", qT("wait")),
        C(!!q && !!d && q.dlq === d.name, "デッドレターキューに orders-dlq を設定", "l-rs1", "デッドレターキューを設定しないと、処理に失敗し続けるメッセージが、キューに戻り続けます。", "「デッドレターキューを有効にする」にチェックして、orders-dlq を選びます。", qT("dlq")),
        C(!!q && Number(q.maxr) === 3, "最大受信数が 3", "l-rs1", "最大受信数は、何回受信（処理を試行）しても削除されなければ、デッドレターキューへ送る回数です。多すぎると失敗を調べるのが遅れ、少なすぎると一時的な失敗でも退避してしまいます。", "最大受信数を 3 にします。", qT("maxr")),
      ];
    },
  },
  /* 25 --------------------------------------------------------------- */
  {
    id: "a25", cat: "アプリ連携", level: "試験", type: "build",
    practice: "注文が入ったら、在庫の更新と請求処理を別々のシステムが非同期に行う、というのがファンアウトです。送り手は SNS に1回発行するだけで、受け手の追加も、送り手を変えずにできます。",
    points: ["SNS（pub/sub）→ 複数の SQS キュー：ファンアウト", "SQS のアクセスポリシーで、SNS トピックからの送信を許可しないと、メッセージが届かない", "許可は、特定のトピックの ARN に限定する（誰でも送れる許可にしない）", "SQS で受けると、受け手が遅くても、メッセージを失わず順に処理できる"],
    svc: ["sns", "sqs"], app: "SNS", title: "SNS のファンアウト（SQS 2つ）",
    goal: "注文イベントを1回発行すると、在庫キューと請求キューの両方に同じメッセージが届く構成を作ります。",
    req: ["SNS トピック order-events：タイプ スタンダード", "サブスクリプション：プロトコル Amazon SQS、エンドポイントは inventory-queue と billing-queue（2つ）", "各キューのアクセスポリシーで、トピック order-events からの送信を許可（すべての送信元は不可）"],
    steps: ["SNS →「トピックの作成」", "サブスクリプション →「サブスクリプションの作成」を2回（キューごと）", "SQS → キューを選び「アクセスポリシーを編集」で、order-events を許可（2つのキュー）", "上の「採点する」を押す"],
    note: "キュー inventory-queue と billing-queue は作ってあります。SQS へのサブスクリプションは、同じアカウントなら確認の操作は要りませんが、キュー側のアクセスポリシーがないと、メッセージが届きません。",
    lessons: ["l-rs1"],
    seed: () => { const S = emptyState(); addQueue(S, "inventory-queue"); addQueue(S, "billing-queue"); return S; },
    checks: (S) => {
      const tp = S.sns.topics.find((t) => t.name === "order-events"); const inv = S.sqs.queues.find((q) => q.name === "inventory-queue"), bil = S.sqs.queues.find((q) => q.name === "billing-queue");
      const sub = (q) => !!tp && !!q && S.sns.subs.some((s) => s.topic === tp.arn && s.proto === "sqs" && s.ep === q.arn); const allow = (q) => !!tp && !!q && q.allow.includes(tp.arn); const qT = (q) => T.act("sqs-policy", "topic", "sqs-policy", q?.name, "sqs:queues", "sqs");
      return [
        C(tp?.type === "standard", "スタンダードの SNS トピック order-events がある", "l-rs1", "トピックがないか、タイプが違います。FIFO トピックは、順序を守る代わりに、配信先が SQS のキューなどに限られます。", "SNS →「トピックの作成」。タイプ スタンダード、名前 order-events。", T.form("sns-topic", "type", "sns:topics", "sns:topics", "sns")),
        C(sub(inv), "inventory-queue へのサブスクリプション（Amazon SQS）", "l-rs1", "在庫キューへの宛先がありません。トピックに宛先（サブスクリプション）を登録して、初めてメッセージが配られます。", "サブスクリプション →「サブスクリプションの作成」。トピック order-events、プロトコル Amazon SQS、エンドポイントに inventory-queue。", T.form("sns-sub", "proto", "sns:subs", "sns:subs", "sns")),
        C(sub(bil), "billing-queue へのサブスクリプション（Amazon SQS）", "l-rs1", "請求キューへの宛先がありません。2つの宛先を登録すると、同じメッセージが両方に配られます（ファンアウト）。", "もう一度「サブスクリプションの作成」。エンドポイントに billing-queue。", T.form("sns-sub", "proto", "sns:subs", "sns:subs", "sns")),
        C(allow(inv), "inventory-queue のアクセスポリシーが、order-events からの送信を許可", "l-rs1", "SQS のキューは、既定では SNS からのメッセージを受け付けません。キューのアクセスポリシーで、トピックからの送信を許可する必要があります。許可がないと、サブスクリプションがあってもメッセージは届きません。", "SQS → inventory-queue →「アクセスポリシーを編集」で、トピック order-events を選びます。", qT(inv)),
        C(allow(bil), "billing-queue のアクセスポリシーが、order-events からの送信を許可", "l-rs1", "請求キューにも同じ許可が必要です。キューごとに、許可を設定します。", "SQS → billing-queue →「アクセスポリシーを編集」で、トピック order-events を選びます。", qT(bil)),
        C(!!inv && !!bil && !inv.allow.includes("*") && !bil.allow.includes("*"), "「すべての送信元」を許可していない", "l-sc1", "送信元を限定しないと、ほかのトピック（ほかのアカウントのものも）から、このキューにメッセージを送られる恐れがあります。許可は、特定のトピックの ARN に限定します（最小特権）。", "アクセスポリシーでは、「すべての送信元」ではなく、order-events だけを選びます。", qT(inv)),
      ];
    },
  },
  /* 26 --------------------------------------------------------------- */
  {
    id: "a26", cat: "セキュリティ", level: "試験", type: "build",
    practice: "規則で「暗号鍵の使用を記録・制御したい」データは、AWS 管理の鍵ではなく、自分で管理するカスタマー管理型のキーで暗号化します。鍵を管理する人（管理者）と、鍵を使う人・サービス（利用者）を、分けておくのが基本です。",
    points: ["KMS のカスタマーマネージドキー：キーポリシーで、誰が使えるか・管理できるかを決められる", "キーの管理者と利用者を分ける（管理者は、暗号化・復号には使えない）", "自動キーローテーションで、鍵の入れ替えを自動化できる（暗号化済みのデータはそのまま復号できる）", "S3 のデフォルトの暗号化で SSE-KMS を選び、使う KMS キーを指定する"],
    svc: ["kms", "s3"], app: "KMS", title: "KMS のカスタマー管理キーとキーポリシー",
    goal: "バケット app-secrets-xyz のデータを、自分たちで管理するキーで暗号化します。鍵の管理者と利用者を分け、ローテーションも自動にします。",
    req: ["キー：タイプ 対称、キーの使用法 暗号化と復号、エイリアス app-data-key", "キー管理者：key-admin-role のみ。キーユーザー：app-role のみ（管理者と利用者は別）", "自動キーローテーション：有効", "S3 バケット app-secrets-xyz のデフォルトの暗号化を、SSE-KMS（キー app-data-key）にする"],
    steps: ["KMS →「キーを作成」（キーの設定 → ラベル → 管理者 → 利用者）", "作ったキーを選び「キーのローテーションを編集」", "S3 → バケットを選び「デフォルトの暗号化を編集」", "上の「採点する」を押す"],
    note: "ロール key-admin-role（キーを管理する人用）と app-role（アプリ用）、バケット app-secrets-xyz は作ってあります。KMS はリージョンのサービスなので、キーとバケットは、同じリージョン（東京）のものを使います。",
    lessons: ["l-sc5"],
    seed: () => {
      const S = emptyState(); addRole(S, "key-admin-role", { kind: "account", label: "AWS アカウント" }, [], "KMS キーの管理者用"); addRole(S, "app-role", { kind: "service", svc: "EC2" }, [], "アプリ用");
      addBucket(S, "app-secrets-xyz"); return S;
    },
    checks: (S) => {
      const k = S.kms.keys.find((x) => x.alias === "app-data-key"); const b = S.s3.buckets.find((x) => x.name === "app-secrets-xyz"); const kT = (f) => k ? T.act("kms-rot", "rot", "kms-rot", k.id, "kms:keys", "kms") : T.form("kms-create", f, "kms:keys", "kms:keys", "kms");
      return [
        C(!!k && k.type === "symmetric" && k.usage === "encrypt-decrypt", "キー app-data-key（対称・暗号化と復号）がある", "l-sc5", "キーがないか、タイプ・使用法が要件と違います。データの暗号化・復号に使う鍵は、対称キー（暗号化と復号用）です。非対称キーは、署名や、公開鍵による暗号化などに使います。", "KMS →「キーを作成」。キーのタイプ 対称、キーの使用法 暗号化と復号。次の画面でエイリアス app-data-key。", T.form("kms-create", "type", "kms:keys", "kms:keys", "kms")),
        C(!!k?.rot, "自動キーローテーションが有効", "l-sc5", "鍵を長く同じものを使い続けると、万一の漏えいの影響が大きくなります。自動ローテーションを有効にすると、鍵の素材が定期的に入れ替わります（以前の鍵で暗号化したデータも、そのまま復号できます）。", "作ったキーを選び「キーのローテーションを編集」で、自動キーローテーションを有効にします。", kT("type")),
        C(!!k && k.admins.length === 1 && k.admins[0] === "key-admin-role", "キー管理者が key-admin-role だけ", "l-sc5", "キーの管理者は、キーを無効にしたり削除予定にしたりできる強い権限です。管理を担当する役割だけに限定します。", "「キー管理アクセス許可を定義」で key-admin-role だけにチェックします。", T.form("kms-create", "admins", "kms:keys", "kms:keys", "kms")),
        C(!!k && k.users.length === 1 && k.users[0] === "app-role", "キーユーザーが app-role だけ", "l-sc5", "キーを使って暗号化・復号できる人は、必要なアプリだけにします。広く許可すると、暗号化したデータの意味が薄れます。", "「キー使用アクセス許可を定義」で app-role だけにチェックします。", T.form("kms-create", "users", "kms:keys", "kms:keys", "kms")),
        C(!!k && !k.admins.some((a) => k.users.includes(a)), "管理者と利用者が分かれている", "l-sc5", "鍵を管理する人が、データも復号できてしまうと、権限が集中しすぎます。KMS の既定のキーポリシーでも、管理者は、キーを使った暗号化・復号はできません。", "管理者と利用者に、同じロールを入れないようにします。", T.form("kms-create", "users", "kms:keys", "kms:keys", "kms")),
        C(!!k && b?.enc === "SSE-KMS" && b.kms === k.id, "バケット app-secrets-xyz が SSE-KMS（app-data-key）で暗号化", "l-sc5", "バケットの暗号化が、まだ SSE-S3（S3 が管理する鍵）のままか、別のキーです。要件の「自分たちが管理する鍵」は、SSE-KMS でカスタマーマネージドキーを選びます。", "S3 → バケット →「デフォルトの暗号化を編集」。SSE-KMS を選び、AWS KMS キーで app-data-key を選びます。", b ? [`[data-form="s3-enc"] [data-f="kms"]`, `[data-do="s3-enc"][data-for="${b.name}"]`, `.aw-row[data-id="${b.name}"]`, `[data-page="s3:buckets"]`, `[data-svc="s3"]`] : []),
      ];
    },
  },
  /* 27 --------------------------------------------------------------- */
  {
    id: "a27", cat: "可用性・DR", level: "実務", type: "build",
    practice: "サーバーや DB のバックアップは、人が覚えて取るのではなく、AWS Backup のバックアッププランで、スケジュール・保持期間・保存先を決めて自動にします。タグで対象を指定すれば、あとから増えたサーバーも漏れません。",
    points: ["AWS Backup：複数のサービスのバックアップを、1か所のポリシーで管理", "リソースの割り当てはタグで行うと、あとから増えたリソースも自動で対象になる", "バックアップボールトは KMS キーで暗号化。別リージョンへコピーして、リージョン障害にも備える", "保持期間が終わると、バックアップは自動で削除される（ライフサイクル）"],
    svc: ["backup", "kms"], app: "AWS Backup", title: "AWS Backup のバックアッププランとボールト",
    goal: "本番のサーバーを毎日自動でバックアップし、一定期間残します。別のリージョンにもコピーを残して、災害にも備えます。",
    req: ["バックアップボールト prod-vault：暗号化キーは backup-key（カスタマー管理）", "バックアッププラン daily-plan：ルール 毎日、保持期間 35 日（練習の入力値）、バックアップボールト prod-vault、別リージョン（大阪）へコピー", "リソースの割り当て：タグ backup = daily が付いたリソースを自動で対象にする（ID の個別指定はしない）", "結果として db-server が保護対象になり、タグのない web-1 は対象外"],
    steps: ["AWS Backup → バックアップボールト →「バックアップボールトを作成」", "バックアッププラン →「バックアッププランを作成」（ルール・リソースの割り当て）", "プランの詳細で、保護されるリソースを確かめる", "上の「採点する」を押す"],
    note: "KMS キー backup-key と、EC2 の db-server（タグ backup=daily）・web-1（タグなし）は作ってあります。コピー先の別リージョンにも、実際にはボールトが必要ですが、この練習では選ぶだけにしています。",
    lessons: ["l-rs6", "l-sc5"],
    seed: () => {
      const S = emptyState(); const { pa } = baseNet(S);
      S.kms.keys.push({ id: "11111111-2222-4333-8444-555555555555", alias: "backup-key", type: "symmetric", usage: "encrypt-decrypt", desc: "AWS Backup 用", admins: [], users: [], rot: true, r: TOKYO });
      addInst(S, { id: "i-0db1a2b3c4", name: "db-server", subnet: pa.id, tags: { backup: "daily" } }); addInst(S, { id: "i-0web1a2b3c", name: "web-1", subnet: pa.id });
      return S;
    },
    checks: (S) => {
      const v = S.backup.vaults.find((x) => x.name === "prod-vault"); const k = S.kms.keys.find((x) => x.alias === "backup-key"); const p = S.backup.plans.find((x) => x.name === "daily-plan"); const rule = p?.rules[0]; const tg = p ? backupTargets(S, p) : [];
      const pT = (f) => p ? [`[data-do="delete"][data-for="daily-plan"]`, `.aw-row[data-id="daily-plan"]`, `[data-page="backup:plans"]`, `[data-svc="backup"]`] : T.form("backup-plan", f, "backup:plans", "backup:plans", "backup");
      return [
        C(!!v, "バックアップボールト prod-vault がある", "l-rs6", "ボールトは、バックアップの保存場所です。ボールトを作って、そこへプランからバックアップを保存します。", "AWS Backup → バックアップボールト →「バックアップボールトを作成」。名前 prod-vault。", T.form("backup-vault", "name", "backup:vaults", "backup:vaults", "backup")),
        C(!!v && !!k && v.key === k.id, "ボールトの暗号化キーが backup-key", "l-sc5", "ボールトを AWS 管理のキーで暗号化すると、鍵の使用を細かく制御できません。要件の「カスタマー管理のキー」を選びます。", "暗号化キーで backup-key を選びます。", T.form("backup-vault", "key", "backup:vaults", "backup:vaults", "backup")),
        C(rule?.freq === "daily", "バックアップの頻度が毎日", "l-rs6", "頻度が違います。バックアップの頻度は、失っても許せるデータの量（RPO）で決めます。", "ルールのバックアップ頻度を「毎日」にします。", pT("freq")),
        C(!!rule && Number(rule.ret) === 35, "保持期間が 35 日", "l-co2", "保持期間は、いつまで復元したいか、と、保存料金の兼ね合いで決めます。短すぎると復元できず、長すぎると料金がかさみます。", "保持期間を 35（日）にします。", pT("ret")),
        C(!!rule && rule.vault === "prod-vault", "保存先のボールトが prod-vault", "l-rs6", "ルールの保存先は、必ずボールトを指定します。", "ルールの「バックアップボールト」で prod-vault を選びます。", pT("vault")),
        C(rule?.copy === "ap-northeast-3", "別リージョン（大阪）へコピーする", "l-rs5", "同じリージョンの中だけのバックアップは、リージョン全体の障害には役立ちません。別リージョンへコピーすると、災害対策（DR）の復旧ポイントになります。", "「別のリージョンへコピー」で、アジアパシフィック（大阪）を選びます。", pT("copy")),
        C(p?.assign?.k === "backup" && p.assign.v === "daily" && tg.some((i) => i.name === "db-server") && !tg.some((i) => i.name === "web-1"), "タグ backup=daily で割り当てられ、db-server が対象・web-1 は対象外", "l-rs6", "リソースを1つずつ ID で指定すると、あとから増えたサーバーが、バックアップから漏れます。タグ（backup=daily）で割り当てれば、タグを付けるだけで自動的に対象になります。", "「リソースの割り当て」で、タグのキー backup、値 daily を指定します。", pT("tagk")),
      ];
    },
  },
  /* 28 --------------------------------------------------------------- */
  {
    id: "a28", cat: "ストレージ", level: "試験", type: "build",
    practice: "複数のサーバーが、同じファイルを同時に読み書きしたいときは、EFS で共有します。EBS は1つの AZ・基本的に1台用、S3 はオブジェクト用で、ファイルとして共有するなら EFS です。",
    points: ["EFS：複数の EC2（Linux）から同時にマウントできる共有ファイルシステム（NFS）", "マウントターゲットは AZ ごとに作る。複数 AZ にして、1つの AZ の障害に備える", "マウントターゲットのセキュリティグループで、NFS（2049）を、サーバーの SG から許可", "保存時の暗号化は、作成時に有効にする"],
    svc: ["efs", "vpc"], app: "EFS", title: "EFS を2つの AZ から共有",
    goal: "2つの AZ にある Web サーバーが、同じファイルを共有して読み書きできるようにします。1つの AZ が止まっても、もう一方からファイルを使えるようにします。",
    req: ["ファイルシステム shared-files：保存時の暗号化 有効、パフォーマンスモード 汎用", "マウントターゲット：private-a（1a）と private-c（1c）の2つの AZ", "マウントターゲットのセキュリティグループ：efs-sg", "efs-sg：NFS（2049）を web-sg から許可（0.0.0.0/0 には開けない）"],
    steps: ["EFS →「ファイルシステムを作成」（名前・VPC・マウントターゲット）", "VPC → セキュリティグループ → efs-sg の「インバウンドルールを編集」", "上の「採点する」を押す"],
    note: "app-vpc（private-a/c）、web-sg を付けた web-1（1a）と web-2（1c）、空のセキュリティグループ efs-sg は作ってあります。EFS は Linux 用で、Windows のファイル共有には FSx for Windows File Server を使います。",
    lessons: ["l-pf1"],
    seed: () => {
      const S = emptyState(); const { v, pr, prc } = baseNet(S, { twoAz: true, nat: true });
      const web = sgAdd(S, "sg-0web1234", "web-sg", v.id, [sgRule("HTTP", "80", { kind: "any" })]); sgAdd(S, "sg-0efs0001", "efs-sg", v.id, []);
      addInst(S, { id: "i-0web1a2b3c", name: "web-1", subnet: pr.id, sg: web.id }); addInst(S, { id: "i-0web2c3d4e", name: "web-2", subnet: prc.id, sg: web.id });
      return S;
    },
    checks: (S) => {
      const fsx = S.efs.fs.find((x) => x.name === "shared-files"); const efsSg = byName(S.vpc.sgs, "efs-sg"), web = byName(S.vpc.sgs, "web-sg");
      const azs = new Set((fsx?.mounts || []).map((m) => m.az)); const fT = (f) => T.form("efs-create", f, "efs:fs", "efs:fs", "efs");
      return [
        C(!!fsx && !!fsx.enc, "ファイルシステム shared-files が暗号化されている", "l-pf1", "ファイルシステムがないか、保存時の暗号化が無効です。EFS の暗号化は、作成するときに決めます（あとから変えられません）。", "EFS →「ファイルシステムを作成」。名前 shared-files、「保存時の暗号化を有効にする」にチェック。", fT("enc")),
        C(fsx?.perf === "general", "パフォーマンスモードが汎用", "l-pf1", "汎用は、ほとんどの用途（Web サーバー・CMS など）に向く既定のモードです。Max I/O は、多数のサーバーから並列に大量アクセスするような、特殊な用途向けです。", "パフォーマンスモードで「汎用」を選びます。", fT("perf")),
        C(azs.size >= 2, "マウントターゲットが2つ以上の AZ にある", "l-pf1", "マウントターゲットは、AZ ごとに作ります。1つの AZ にしかないと、そのサブネットの AZ が止まったときに、別の AZ のサーバーからファイルシステムが使えなくなります。", "ネットワークで、ap-northeast-1a に private-a、ap-northeast-1c に private-c を選びます。", fT("map")),
        C(!!fsx && !!efsSg && fsx.mounts.length > 0 && fsx.mounts.every((m) => m.sg === efsSg.id), "マウントターゲットのセキュリティグループが efs-sg", "l-sc3", "VPC の default のセキュリティグループのままでは、通信の許可を、サーバーごとに適切に決められません。EFS 専用のセキュリティグループ（efs-sg）を付けます。", "ネットワークの「セキュリティグループ」で efs-sg を選びます。", fT("sg")),
        C(allowsFromSg(efsSg, 2049, web), "efs-sg：NFS（2049）を web-sg から許可", "l-sc3", "EFS は NFS（TCP 2049）でマウントします。マウントターゲット側で、サーバーのセキュリティグループからの 2049 を許可しないと、マウント時にタイムアウトします。", "efs-sg を選び「インバウンドルールを編集」。タイプ NFS、ソースの種類 セキュリティグループで web-sg。", T.act("sg-inbound", "inb", "sg-inbound", efsSg?.id, "vpc:sgs", "vpc")),
        C(!!efsSg && !openAny(efsSg), "efs-sg を 0.0.0.0/0 に開けていない", "l-sc3", "ファイルシステムを全世界に開ける必要はありません。サーバーのセキュリティグループだけを許可します。", "efs-sg の送信元は、web-sg の 2049 の1行だけにします。", T.act("sg-inbound", "inb", "sg-inbound", efsSg?.id, "vpc:sgs", "vpc")),
      ];
    },
  },
  /* 29 --------------------------------------------------------------- */
  {
    id: "a29", cat: "セキュリティ", level: "試験", type: "build",
    practice: "複数アカウントを持つ会社が、使ってよいリージョンを統制する典型的な方法です。サービスコントロールポリシー（SCP）を組織のガードレールとして使うと、アカウントの管理者でも、範囲の外には出られません。",
    points: ["SCP は、権限を「与える」ものではなく、使える権限の「上限」を決める", "FullAWSAccess を外すと、ほかに許可する SCP がなければ、何も許可されなくなる", "管理アカウントには SCP は効かない", "リージョン制限では、IAM・CloudFront・Route 53 などのグローバルサービスを例外にする"],
    svc: ["orgs"], app: "Organizations", title: "Organizations の SCP でリージョンを制限",
    goal: "Workloads の OU（本番・開発のアカウント）で、東京と大阪以外のリージョンを使えないようにします。",
    req: ["SCP deny-other-regions：許可するリージョンは 東京（ap-northeast-1）と 大阪（ap-northeast-3）だけ", "グローバルサービス（IAM・CloudFront・Route 53 など）は、制限の対象から除外する", "アタッチ先：OU Workloads", "FullAWSAccess は、Workloads に付けたまま（外さない）"],
    steps: ["Organizations → サービスコントロールポリシー →「ポリシーを作成」", "組織構造 → Workloads を選び「SCP をアタッチ/デタッチ」", "上の「採点する」を押す"],
    note: "組織は、管理アカウント management と、Workloads の OU 配下の prod-account・dev-account でできています。SCP が効かない管理アカウント（management）では、リージョンの制限は効きません。",
    lessons: ["l-sc2"],
    seed: () => {
      const S = emptyState(); const o = S.orgs;
      o.scps.push({ id: "p-FullAWSAccess", name: "FullAWSAccess", type: "aws", desc: "すべてのサービス・操作を許可する、AWS 管理の SCP（既定でアタッチ済み）", regions: [], glob: false });
      o.ous.push({ id: "r-ab12", name: "Root", scps: ["p-FullAWSAccess"] }, { id: "ou-ab12-workloads", name: "Workloads", scps: ["p-FullAWSAccess"] });
      o.accts.push({ id: "111111111111", name: "management", email: "mgmt@example.com", ou: "r-ab12" }, { id: "222222222222", name: "prod-account", email: "prod@example.com", ou: "ou-ab12-workloads" }, { id: "333333333333", name: "dev-account", email: "dev@example.com", ou: "ou-ab12-workloads" });
      return S;
    },
    checks: (S) => {
      const p = S.orgs.scps.find((x) => x.name === "deny-other-regions"); const w = S.orgs.ous.find((x) => x.name === "Workloads"); const pT = (f) => T.form("scp-create", f, "orgs:scps", "orgs:scps", "orgs");
      const rg = (p?.regions || []).slice().sort().join(",");
      return [
        C(!!p, "SCP deny-other-regions がある", "l-sc2", "リージョンを制限する SCP がまだありません。", "Organizations → サービスコントロールポリシー →「ポリシーを作成」。名前 deny-other-regions。", pT("name")),
        C(rg === "ap-northeast-1,ap-northeast-3", "許可するリージョンが 東京 と 大阪 だけ", "l-sc2", "許可するリージョンが、要件の東京・大阪と合っていません。ほかのリージョンは、この SCP で使えなくなります（リソースの作成など）。", "許可するリージョンで、東京と大阪だけにチェックします。", pT("regions")),
        C(!!p?.glob, "グローバルサービスを、制限の対象から除外している", "l-sc2", "IAM・CloudFront・Route 53 などは、実際のエンドポイントが米国東部（バージニア北部）などにあります。除外しないと、東京・大阪だけを許可した制限でも、これらのサービスが使えなくなります。", "「グローバルサービスを除外する」にチェックします。", pT("glob")),
        C(!!p && !!w && w.scps.includes(p.id), "OU Workloads にアタッチされている", "l-sc2", "SCP は、アタッチした OU・アカウントとその配下にだけ効きます。作っただけでは、何も制限されません。", "組織構造 → Workloads →「SCP をアタッチ/デタッチ」で deny-other-regions にチェックします。", p ? T.act("ou-scps", "sel", "ou-scps", w?.id, "orgs:ous", "orgs") : pT("name")),
        C(!!w && w.scps.includes("p-FullAWSAccess"), "FullAWSAccess が Workloads に付いたまま", "l-sc2", "SCP は許可を「与える」のではなく、使える範囲の「上限」を決めます。FullAWSAccess（すべて許可）を外すと、ほかに許可する SCP がなければ、上限がなくなって何も使えなくなります。リージョンの制限は、「ほかのリージョンを拒否」する SCP を、FullAWSAccess と併用して作ります。", "Workloads には、FullAWSAccess と deny-other-regions の両方が付いた状態にします。", T.act("ou-scps", "sel", "ou-scps", w?.id, "orgs:ous", "orgs")),
      ];
    },
  },
  /* 30 --------------------------------------------------------------- */
  {
    id: "a30", cat: "可用性・DR", level: "試験", type: "build",
    practice: "大切なデータを別リージョンにも自動で複製しておけば、リージョン全体の障害でも、データを失わずに復旧できます。規制で、離れた場所への保管が求められるときにも使います。",
    points: ["クロスリージョンレプリケーション（CRR）：別リージョンのバケットへ、非同期に自動コピー", "コピー元とコピー先の両方で、バージョニングが必要", "有効にする前からあるオブジェクトは、自動ではコピーされない", "コピー先のバケットも、非公開・暗号化など、コピー元と同じ水準で守る"],
    svc: ["s3"], app: "S3", title: "S3 のクロスリージョンレプリケーション",
    goal: "東京のバケット orders-tokyo-xyz のデータを、大阪のバケット orders-osaka-xyz へ自動で複製します。",
    req: ["コピー元 orders-tokyo-xyz とコピー先 orders-osaka-xyz の、両方のバージョニングを有効にする", "コピー元にレプリケーションルールを作る：バケット内のすべてのオブジェクトを orders-osaka-xyz へ", "コピー先は大阪リージョン（別リージョン）で、非公開（ブロックパブリックアクセス ON）のまま"],
    steps: ["S3 → 各バケットを選び「バージョニングを編集」で有効にする（2つ）", "コピー元を選び「レプリケーションルールを作成」", "上の「採点する」を押す"],
    note: "バケット orders-tokyo-xyz（東京）と orders-osaka-xyz（大阪）は作ってあります。レプリケーションを有効にする前にあったオブジェクトは、自動ではコピーされません（別の仕組みが要ります）。",
    lessons: ["l-rs5", "l-rs6"],
    seed: () => { const S = emptyState(); addBucket(S, "orders-tokyo-xyz"); addBucket(S, "orders-osaka-xyz", { r: "ap-northeast-3" }); return S; },
    checks: (S) => {
      const s = S.s3.buckets.find((b) => b.name === "orders-tokyo-xyz"), d = S.s3.buckets.find((b) => b.name === "orders-osaka-xyz");
      const bT = (f, a) => s ? [`[data-form="${a}"] [data-f="${f}"]`, `[data-do="${a}"][data-for="${s.name}"]`, `.aw-row[data-id="${s.name}"]`, `[data-page="s3:buckets"]`, `[data-svc="s3"]`] : [];
      return [
        C(!!s?.ver, "コピー元 orders-tokyo-xyz のバージョニングが有効", "l-rs6", "レプリケーションは、オブジェクトのバージョンごとにコピーするため、コピー元でバージョニングが有効である必要があります。", "S3 → orders-tokyo-xyz を選び「バージョニングを編集」で有効にします。", bT("ver", "s3-ver")),
        C(!!d?.ver, "コピー先 orders-osaka-xyz のバージョニングが有効", "l-rs6", "コピー先でも、バージョニングが有効である必要があります。バケットが大阪にあっても、一覧からそのバケットを選んで設定できます。", "S3 → orders-osaka-xyz を選び「バージョニングを編集」で有効にします。", d ? [`[data-form="s3-ver"] [data-f="ver"]`, `[data-do="s3-ver"][data-for="${d.name}"]`, `.aw-row[data-id="${d.name}"]`, `[data-page="s3:buckets"]`, `[data-svc="s3"]`] : []),
        C(!!s?.repl && s.repl.dest === "orders-osaka-xyz", "orders-tokyo-xyz から orders-osaka-xyz へのレプリケーションルールがある", "l-rs5", "レプリケーションルールがありません。コピー元のバケットに、コピー先と対象を決めたルールを作ります。", "orders-tokyo-xyz を選び「レプリケーションルールを作成」。送信先に orders-osaka-xyz。", bT("dest", "s3-repl")),
        C(!!s?.repl && !!d && d.r !== s.r, "コピー先が別のリージョンにある（クロスリージョン）", "l-rs5", "同じリージョン内のコピー（SRR）は、リージョン全体の障害には備えられません。別のリージョンのバケットを送信先にします（CRR）。", "送信先に、大阪リージョンのバケット orders-osaka-xyz を選びます。", bT("dest", "s3-repl")),
        C(!!d?.bpa, "コピー先も非公開（ブロックパブリックアクセス ON）", "l-sc5", "コピー先のバケットを、公開の設定にしてしまうと、コピーしたデータが公開されます。コピー元と同じ水準で守ります。", "orders-osaka-xyz のブロックパブリックアクセスは、ON のままにします。", d ? [`[data-form="s3-bpa"] [data-f="bpa"]`, `[data-do="s3-bpa"][data-for="${d.name}"]`, `.aw-row[data-id="${d.name}"]`, `[data-page="s3:buckets"]`, `[data-svc="s3"]`] : []),
      ];
    },
  },
];

/* ---------- 一覧の絞り込み・レッスン名 ---------- */
export const CATS = ["IAM", "セキュリティ", "ネットワーク", "コンピューティング", "ストレージ", "データベース", "アプリ連携", "配信", "可用性・DR", "監視", "コスト", "トラブル対応"];
export const LEVELS = ["入門", "実務", "試験"];
export const TYPES = { build: "作る", fix: "直す" };
// 「トラブル対応」は type: "fix" のお題をまとめて見せる分類
export const inCat = (t, c) => c === "トラブル対応" ? t.type === "fix" : t.cat === c;
export const LESSONS = {
  "l-sc1": "IAMの設計", "l-sc2": "複数アカウントとフェデレーション", "l-sc3": "VPCのセキュリティ設計", "l-sc4": "アプリを守るサービス", "l-sc5": "データの暗号化と保護",
  "l-rs1": "疎結合とメッセージング", "l-rs2": "サーバーレスとAPI", "l-rs3": "コンテナ", "l-rs4": "負荷分散とAuto Scaling", "l-rs5": "高可用性と災害対策", "l-rs6": "データベースとデータの耐久性", "l-rs7": "自動化と運用の見える化",
  "l-pf1": "ストレージの選択", "l-pf2": "コンピューティングの性能", "l-pf3": "データベースの選択と性能", "l-pf4": "エッジとグローバル配信", "l-pf5": "ネットワークの構成と接続", "l-pf6": "データの取り込みと分析",
  "l-co1": "コストの見える化と管理", "l-co2": "ストレージのコスト最適化", "l-co3": "コンピューティングのコスト最適化", "l-co4": "データベースとネットワークのコスト最適化", "l-cs1": "総まとめ：要件から設計を選ぶ",
};

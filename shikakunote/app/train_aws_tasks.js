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
    vpc: { vpcs: [], subnets: [], igws: [], rtbs: [], nats: [], eips: [], sgs: [] },
    s3: { buckets: [] },
    ec2: { lts: [], instances: [], tgs: [], lbs: [], asgs: [] },
    rds: { dbs: [], groups: [] },
    sns: { topics: [], subs: [] },
    cw: { alarms: [] },
    budgets: [],
    touched: false,
  };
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
];

/* ---------- 一覧の絞り込み・レッスン名 ---------- */
export const CATS = ["IAM", "ネットワーク", "コンピューティング", "ストレージ", "データベース", "監視", "コスト", "トラブル対応"];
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

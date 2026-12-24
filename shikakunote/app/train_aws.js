// 操作トレーニング（AWS・SAA）— マネジメントコンソールの「配置・流れ・用語・設定項目の名前」に合わせた練習用シミュレーター。
// AWSのロゴ・サービスアイコン画像は使わない。実在のAWSには接続せず、すべてブラウザ内の擬似状態で動く。
// サービスの画面（一覧・詳細・作成ウィザード）は部品として共通化してあり、お題は train_aws_tasks.js に足すだけで増やせる。
import { TASKS, TOKYO, REGIONS, AZS, LESSONS, CATS, LEVELS, TYPES, inCat, emptyState, addVpc, newId, parseCidr, cidrContains, cidrOverlap, effRtb, mainRtb, isPublicSubnet, ruleCidr, fixState, tgTargets, cfStatus, fnLog, backupTargets, GET_OK, roleAllows, peerPairs, s3Path, sqsDup, presignResult, ddbArn, naclOf, naclDecide, aclRule, kmsReadLog, hcOk, dnsAnswer, snsDelivery, vpcReach, dbConnect, s3Cur } from "./train_aws_tasks.js?v=10";
import { FILL } from "./train_aws_fill.js?v=6";
import { createNav, stepsHtml, barHtml, navOn, setNavOn, describe, nowHtml, oopsHtml } from "./train_nav.js?v=6";
import { createHistory, isMac, bindKeys } from "./train_keys.js?v=3";
// 意図しない操作の「戻る」案内（本物のコンソールに「元に戻す」はない。練習では戻せるようにする）
const HIST = createHistory();
let oops = null, prevCk = null, earned = new Set(), navDel = false;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ico = (d, w = 16) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const IC = {
  menu: "M4 6h16M4 12h16M4 18h16", grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18", ok: "M5 12l5 5 9-10", ng: "M12 8v5M12 16.5h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  x: "M6 6l12 12M18 6L6 18", chev: "M9 6l6 6-6 6", down: "M6 9l6 6 6-6", book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5", doc: "M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6",
  check: "M9 11l3 3 8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9", redo: "M4 4v6h6M20 20v-6h-6M5.6 15a8 8 0 0 0 13.4 2M18.4 9A8 8 0 0 0 5 7", plus: "M12 5v14M5 12h14", wrench: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z",
};

/* =====================================================================
   サービスと左メニュー
   ===================================================================== */
const SVCS = {
  iam: { name: "IAM", desc: "アクセス管理（ユーザー・ロール・ポリシー）", global: true, nav: [["アクセス管理", [["roles", "ロール"], ["policies", "ポリシー"], ["cpols", "カスタマー管理ポリシー"], ["-", "ユーザーグループ"], ["-", "ユーザー"]]]] },
  vpc: { name: "VPC", desc: "仮想ネットワーク", nav: [["仮想プライベートクラウド", [["vpcs", "お使いの VPC"], ["subnets", "サブネット"], ["rtbs", "ルートテーブル"], ["igws", "インターネットゲートウェイ"], ["eips", "Elastic IP"], ["nats", "NAT ゲートウェイ"], ["endpoints", "エンドポイント"], ["peerings", "ピアリング接続"]]], ["Transit Gateway", [["tgws", "Transit Gateway"], ["tgwatts", "Transit Gateway アタッチメント"]]], ["セキュリティ", [["nacls", "ネットワーク ACL"], ["sgs", "セキュリティグループ"]]]] },
  ec2: { name: "EC2", desc: "仮想サーバー・ロードバランサー・Auto Scaling", nav: [["インスタンス", [["instances", "インスタンス"], ["lts", "起動テンプレート"]]], ["ロードバランシング", [["lbs", "ロードバランサー"], ["tgs", "ターゲットグループ"]]], ["Auto Scaling", [["asgs", "Auto Scaling グループ"]]], ["Elastic Block Store", [["vols", "ボリューム"], ["snaps", "スナップショット"]]]] },
  s3: { name: "S3", desc: "オブジェクトストレージ", global: true, nav: [["", [["buckets", "汎用バケット"], ["-", "アクセスポイント"]]]] },
  rds: { name: "RDS", desc: "マネージドなリレーショナルデータベース", nav: [["", [["dbs", "データベース"], ["proxies", "プロキシ"], ["groups", "サブネットグループ"], ["-", "スナップショット"]]]] },
  cw: { name: "CloudWatch", desc: "監視（メトリクス・アラーム・ログ）", nav: [["アラーム", [["alarms", "すべてのアラーム"]]], ["", [["-", "ロググループ"], ["-", "メトリクス"]]]] },
  sns: { name: "SNS", desc: "通知（pub/sub）", nav: [["", [["topics", "トピック"], ["subs", "サブスクリプション"]]]] },
  budgets: { name: "Billing and Cost Management", short: "Budgets", desc: "請求・予算（Budgets）", global: true, nav: [["予算と計画", [["list", "予算"]]], ["", [["-", "Cost Explorer"]]]] },
  lambda: { name: "Lambda", desc: "サーバーレスの関数（イベント駆動）", nav: [["", [["fns", "関数"], ["-", "レイヤー"]]]] },
  apigw: { name: "API Gateway", desc: "API の作成・公開・保護", nav: [["", [["apis", "API"], ["-", "カスタムドメイン名"]]]] },
  ddb: { name: "DynamoDB", desc: "サーバーレスの NoSQL データベース", nav: [["", [["tables", "テーブル"], ["-", "バックアップ"]]]] },
  sqs: { name: "SQS", desc: "メッセージキュー（疎結合）", nav: [["", [["queues", "キュー"]]]] },
  kms: { name: "KMS", desc: "暗号化キーの管理（Key Management Service）", nav: [["", [["keys", "カスタマー管理型のキー"], ["-", "AWS 管理型のキー"]]]] },
  backup: { name: "AWS Backup", desc: "バックアップの一元管理", nav: [["マイアカウント", [["plans", "バックアッププラン"], ["vaults", "バックアップボールト"]]]] },
  efs: { name: "EFS", desc: "共有ファイルシステム（Elastic File System）", nav: [["", [["fs", "ファイルシステム"], ["-", "アクセスポイント"]]]] },
  r53: { name: "Route 53", desc: "DNS・ヘルスチェック・ルーティング", global: true, nav: [["DNS 管理", [["zones", "ホストゾーン"]]], ["", [["hcs", "ヘルスチェック"]]]] },
  cf: { name: "CloudFront", desc: "コンテンツ配信ネットワーク（CDN）", global: true, nav: [["", [["dists", "ディストリビューション"], ["-", "ポリシー"]]]] },
  orgs: { name: "AWS Organizations", short: "Organizations", desc: "複数アカウントの管理・SCP", global: true, nav: [["", [["accts", "AWS アカウント"], ["ous", "組織構造"], ["scps", "サービスコントロールポリシー"]]]] },
  secrets: { name: "Secrets Manager", short: "Secrets", desc: "シークレット（認証情報）の保管と自動ローテーション", nav: [["", [["list", "シークレット"], ["-", "レプリケーション"]]]] },
  waf: { name: "WAF & Shield", short: "WAF", desc: "Web アプリケーションファイアウォール（AWS WAF）", nav: [["AWS WAF", [["acls", "Web ACL"], ["-", "ルールグループ"]]]] },
  ecache: { name: "ElastiCache", desc: "インメモリキャッシュ（Valkey・Redis OSS・Memcached）", nav: [["", [["clusters", "キャッシュ"], ["-", "サブネットグループ"]]]] },
  trail: { name: "CloudTrail", desc: "API 操作の記録（監査ログ）", nav: [["", [["trails", "証跡"], ["-", "イベント履歴"]]]] },
};
const KEYWORDS = { iam: "iam ロール ポリシー 権限", vpc: "vpc サブネット ネットワーク nat ゲートウェイ セキュリティグループ ルート acl nacl ネットワークacl エンドポイント transit gateway tgw トランジット ハブ", ec2: "ec2 インスタンス サーバー ロードバランサー alb elb auto scaling 起動テンプレート", s3: "s3 バケット ストレージ", rds: "rds データベース db mysql", cw: "cloudwatch アラーム 監視 メトリクス", sns: "sns 通知 トピック メール", budgets: "budgets 予算 請求 billing コスト", lambda: "lambda 関数 サーバーレス", apigw: "api gateway api エーピーアイ", ddb: "dynamodb テーブル nosql", sqs: "sqs キュー メッセージ デッドレター", kms: "kms 暗号 キー", backup: "backup バックアップ ボールト", efs: "efs ファイル 共有 nfs", r53: "route53 route 53 dns ドメイン ヘルスチェック", cf: "cloudfront cdn 配信 oac", orgs: "organizations scp アカウント 組織", secrets: "secrets manager シークレット パスワード ローテーション 認証情報", waf: "waf shield web acl ファイアウォール sql インジェクション レート", ecache: "elasticache キャッシュ valkey redis memcached", trail: "cloudtrail 証跡 監査 ログ" };

const POLICIES = [
  ["AdministratorAccess", "AWS 管理 - ジョブ機能", "すべてのサービスのすべての操作を許可"],
  ["PowerUserAccess", "AWS 管理 - ジョブ機能", "IAM などの管理を除くほぼすべての操作を許可"],
  ["AmazonS3FullAccess", "AWS 管理", "S3 のすべての操作（読み書き・削除）を許可"],
  ["AmazonS3ReadOnlyAccess", "AWS 管理", "S3 の読み取りだけを許可"],
  ["AmazonEC2FullAccess", "AWS 管理", "EC2 のすべての操作を許可"],
  ["AmazonEC2ReadOnlyAccess", "AWS 管理", "EC2 の読み取りだけを許可"],
  ["AmazonSSMManagedInstanceCore", "AWS 管理", "Systems Manager の基本機能（Session Manager など）"],
  ["CloudWatchAgentServerPolicy", "AWS 管理", "CloudWatch エージェントからメトリクス・ログを送る"],
  ["AmazonDynamoDBReadOnlyAccess", "AWS 管理", "DynamoDB の読み取りだけを許可"],
  ["AmazonDynamoDBFullAccess", "AWS 管理", "DynamoDB のすべての操作を許可"],
  ["AWSLambdaBasicExecutionRole", "AWS 管理", "Lambda がログ（CloudWatch Logs）を書くための基本の権限"],
  ["orders-table-rw", "カスタマー管理（練習用）", "DynamoDB の orders テーブルへの GetItem・PutItem だけを許可"],
];
const RULE_TYPES = [["HTTPS", "443"], ["HTTP", "80"], ["SSH", "22"], ["RDP", "3389"], ["MYSQL/Aurora", "3306"], ["PostgreSQL", "5432"], ["NFS", "2049"], ["カスタム TCP", ""], ["すべてのトラフィック", "すべて"]];
const S3_CLASSES = [["STANDARD_IA", "標準-IA"], ["INTELLIGENT_TIERING", "Intelligent-Tiering"], ["ONEZONE_IA", "1 ゾーン-IA"], ["GLACIER_IR", "Glacier Instant Retrieval"], ["GLACIER", "Glacier Flexible Retrieval"], ["DEEP_ARCHIVE", "Glacier Deep Archive"]];
const TAKEN_BUCKETS = ["test", "logs", "backup", "my-bucket", "app-logs", "example"];
const ACCOUNT = "123456789012";
const ENGINES = { valkey: "Valkey", redis: "Redis OSS", memcached: "Memcached" };

/* =====================================================================
   状態
   ===================================================================== */
let coachT = 0, WANT = null;
let S, task, root, saveKey, nav, sel = null, F = null, sideOpen = false, svcOpen = false, q = "", modal = null, grade = null, toastT = 0, reveal = -1, coachOpen = false, favOpen = false, listOpen = false, NAV = null, EXAM = "saa";
const reg = (list) => list.filter((x) => !x.r || x.r === S.region);
const regName = (r) => REGIONS.find((x) => x[0] === r)?.[1] || r;
const vpcOf = (id) => S.vpc.vpcs.find((v) => v.id === id);
const subOf = (id) => S.vpc.subnets.find((s) => s.id === id);
const sgOf = (id) => S.vpc.sgs.find((s) => s.id === id);
const nm = (x) => (x?.name ? `${x.id}（${x.name}）` : x?.id || "-");
const vpcOpts = () => reg(S.vpc.vpcs).map((v) => [v.id, nm(v)]);
const subOpts = (vpc) => reg(S.vpc.subnets).filter((s) => !vpc || s.vpc === vpc).map((s) => [s.id, `${nm(s)} ・ ${s.az} ・ ${s.cidr}`]);
const sgOpts = (vpc) => reg(S.vpc.sgs).filter((s) => !vpc || s.vpc === vpc).map((s) => [s.id, `${s.id}（${s.name}）`]);
const tgOpts = (vpc) => reg(S.ec2.tgs).filter((t) => !vpc || t.vpc === vpc).map((t) => [t.name, `${t.name}（${t.proto}:${t.port}）`]);
const policyOpts = () => [...POLICIES.map(([n, ty, d]) => [n, n, `${ty} ・ ${d}`]), ...S.iam.pols.map((p) => [p.name, p.name, `カスタマー管理 ・ ${p.desc}`])];
const ec2Roles = () => S.iam.roles.filter((r) => r.trust.kind === "service" && r.trust.svc === "EC2");
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || "").trim());
const isInt = (s) => /^\d+$/.test(String(s ?? "").trim());
function persist() { S.touched = true; const j = JSON.stringify(S); try { localStorage.setItem(saveKey, j); } catch {} HIST.push(j); }
function toast(msg) { const t = root.querySelector("#aw-toast"); if (!t) return; t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }
// 状態の表示：本物（Cloudscape の Status indicator）と同じく、丸にチェック・丸にバツ・三角にびっくりの形
const ST_IC = { ok: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.7 2.7L16 9.5", ng: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 9l6 6M15 9l-6 6", warn: "M12 3.5L2.5 20h19zM12 10v4.5M12 17.5h.01" };
const badge = (text, kind = "ok") => `<span class="aw-st aw-st-${kind}">${ico(ST_IC[kind] || ST_IC.warn, 16)}${esc(text)}</span>`;
const kv = (rows) => `<dl class="aw-kv">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v === "" || v == null ? "-" : v}</dd></div>`).join("")}</dl>`;
const mini = (head, rows, empty = "ありません") => `<div class="aw-tw"><table class="aw-tbl aw-mini"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${head.length}" class="aw-empty">${esc(empty)}</td></tr>`}</tbody></table></div>`;
const routeStatus = (rt, r) => r.target === "local" || S.vpc.igws.some((g) => g.id === r.target && g.vpc === rt.vpc) || S.vpc.nats.some((n) => n.id === r.target) || S.vpc.endpoints.some((e) => e.id === r.target) || S.vpc.peerings.some((p) => p.id === r.target && p.status === "active") || (S.vpc.tgwAtts || []).some((a) => a.tgw === r.target && a.vpc === rt.vpc) ? badge("アクティブ") : badge("ブラックホール", "ng");
const tgtLabel = (t) => { if (t === "local") return "local"; const g = S.vpc.igws.find((x) => x.id === t); if (g) return `${t}${g.name ? `（${esc(g.name)}）` : ""}`; const n = S.vpc.nats.find((x) => x.id === t); if (n) return `${t}${n.name ? `（${esc(n.name)}）` : ""}`; const ep = S.vpc.endpoints.find((x) => x.id === t); if (ep) return `${t}（VPC エンドポイント）`; const tg = (S.vpc.tgws || []).find((x) => x.id === t); if (tg) return `${t}（Transit Gateway${tg.name ? ` ${esc(tg.name)}` : ""}）`; const pc = S.vpc.peerings.find((x) => x.id === t); if (pc) return `${t}（ピアリング接続${pc.name ? ` ${esc(pc.name)}` : ""}）`; return `${esc(t)}（削除済み）`; };
const princLabel = (p) => (p === "*" ? "*（全員・パブリック）" : p.startsWith("role:") ? `arn:aws:iam::${ACCOUNT}:role/${p.slice(5)}` : p.startsWith("cf:") ? `CloudFront ディストリビューション ${p.slice(3)}${S.cf.dists.some((d) => d.id === p.slice(3)) ? "" : "（存在しません）"}` : p);
const kmsAlias = (id) => S.kms.keys.find((k) => k.id === id)?.alias || id;
const srcLabel = (src) => src.kind === "sg" ? (src.v === "self" ? "このセキュリティグループ自身" : `${esc(src.v)}（${esc(sgOf(src.v)?.name || "?")}）`) : esc(ruleCidr(src));

/* =====================================================================
   一覧ページの定義（列・詳細・アクション）。サービスを足すときはここに1ページ分を書く
   ===================================================================== */
const PAGES = {
  "iam:roles": { t: "ロール", rows: () => S.iam.roles, id: (r) => r.name, global: true,
    cols: [["ロール名", (r) => `<b>${esc(r.name)}</b>`], ["信頼されたエンティティ", (r) => r.trust.kind === "service" ? `AWS のサービス: ${esc(r.trust.svc)}` : esc(r.trust.label || r.trust.kind)], ["許可ポリシー", (r) => esc(r.policies.join(", ") || "-")]],
    create: ["ロールを作成", "iam-role"],
    detail: (r) => kv([["ARN", `arn:aws:iam::${ACCOUNT}:role/${esc(r.name)}`], ["信頼されたエンティティ", r.trust.kind === "service" ? `AWS のサービス: ${esc(r.trust.svc)}` : esc(r.trust.label)], ["インスタンスプロファイル ARN", r.trust.svc === "EC2" ? `arn:aws:iam::${ACCOUNT}:instance-profile/${esc(r.name)}` : ""], ["説明", esc(r.desc)]]) + `<h4 class="aw-h4">許可ポリシー</h4>` + mini(["ポリシー名", "タイプ"], r.policies.map((p) => [esc(p), S.iam.pols.some((x) => x.name === p) ? "カスタマー管理" : "AWS 管理"])),
    dos: () => [{ k: "iam-attach", l: "許可を管理", form: "iam-attach", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { S.iam.roles = S.iam.roles.filter((x) => x !== r); } },
  "iam:policies": { t: "ポリシー", rows: () => POLICIES.map(([name, type, d]) => ({ name, type, d })), id: (r) => r.name, global: true, ro: true,
    cols: [["ポリシー名", (r) => `<b>${esc(r.name)}</b>`], ["タイプ", (r) => esc(r.type)], ["説明", (r) => esc(r.d)]], createOff: "ポリシーの作成" },
  "vpc:vpcs": { t: "お使いの VPC", rows: () => reg(S.vpc.vpcs), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["VPC ID", (r) => esc(r.id)], ["状態", () => badge("使用可能")], ["IPv4 CIDR", (r) => esc(r.cidr)], ["メインルートテーブル", (r) => esc(mainRtb(S, r.id)?.id)]],
    create: ["VPC を作成", "vpc-create"],
    detail: (r) => kv([["VPC ID", esc(r.id)], ["IPv4 CIDR", esc(r.cidr)], ["リージョン", esc(regName(r.r))], ["メインルートテーブル", esc(mainRtb(S, r.id)?.id)], ["サブネット", esc(S.vpc.subnets.filter((s) => s.vpc === r.id).map((s) => s.name || s.id).join(", "))]]),
    dos: () => [{ k: "delete", l: "VPC を削除", del: true }],
    del: (r) => { if (S.vpc.subnets.some((s) => s.vpc === r.id) || S.vpc.igws.some((g) => g.vpc === r.id)) return "この VPC にはサブネットやアタッチされたインターネットゲートウェイがあるため削除できません。先にそれらを削除・デタッチします。"; S.vpc.vpcs = S.vpc.vpcs.filter((x) => x !== r); S.vpc.rtbs = S.vpc.rtbs.filter((t) => t.vpc !== r.id); S.vpc.sgs = S.vpc.sgs.filter((t) => t.vpc !== r.id); } },
  "vpc:subnets": { t: "サブネット", rows: () => reg(S.vpc.subnets), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["サブネット ID", (r) => esc(r.id)], ["VPC", (r) => esc(nm(vpcOf(r.vpc)))], ["IPv4 CIDR", (r) => esc(r.cidr)], ["アベイラビリティーゾーン", (r) => esc(r.az)], ["ルートテーブル", (r) => esc(effRtb(S, r)?.id)]],
    create: ["サブネットを作成", "subnet-create"],
    detail: (r) => { const rt = effRtb(S, r); return kv([["サブネット ID", esc(r.id)], ["VPC", esc(nm(vpcOf(r.vpc)))], ["IPv4 CIDR", esc(r.cidr)], ["アベイラビリティーゾーン", esc(r.az)], ["ルートテーブル", `${esc(nm(rt))}${rt?.main ? "（メイン・明示的な関連付けなし）" : ""}`]]) + `<h4 class="aw-h4">ルート（このサブネットに効いているルートテーブル）</h4>` + mini(["送信先", "ターゲット", "ステータス"], (rt?.routes || []).map((x) => [esc(x.dest), tgtLabel(x.target), routeStatus(rt, x)])); },
    dos: () => [{ k: "delete", l: "サブネットを削除", del: true }],
    del: (r) => { if (S.vpc.nats.some((n) => n.subnet === r.id) || S.ec2.instances.some((n) => n.subnet === r.id)) return "このサブネットには NAT ゲートウェイやインスタンスがあるため削除できません。"; S.vpc.subnets = S.vpc.subnets.filter((x) => x !== r); S.vpc.rtbs.forEach((t) => (t.assoc = t.assoc.filter((a) => a !== r.id))); } },
  "vpc:rtbs": { t: "ルートテーブル", rows: () => reg(S.vpc.rtbs), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["ルートテーブル ID", (r) => esc(r.id)], ["明示的なサブネットの関連付け", (r) => esc(r.assoc.map((a) => subOf(a)?.name || a).join(", ") || "-")], ["メイン", (r) => (r.main ? "はい" : "いいえ")], ["VPC", (r) => esc(nm(vpcOf(r.vpc)))]],
    create: ["ルートテーブルを作成", "rtb-create"],
    detail: (r) => `<h4 class="aw-h4">ルート</h4>` + mini(["送信先", "ターゲット", "ステータス"], r.routes.map((x) => [esc(x.dest), tgtLabel(x.target), routeStatus(r, x)])) +
      `<h4 class="aw-h4">明示的なサブネットの関連付け</h4>` + mini(["サブネット", "IPv4 CIDR"], r.assoc.map((a) => subOf(a)).filter(Boolean).map((s) => [esc(nm(s)), esc(s.cidr)])) +
      (r.main ? `<h4 class="aw-h4">明示的な関連付けのないサブネット（このメインルートテーブルが効く）</h4>` + mini(["サブネット", "IPv4 CIDR"], S.vpc.subnets.filter((s) => s.vpc === r.vpc && !S.vpc.rtbs.some((t) => t.assoc.includes(s.id))).map((s) => [esc(nm(s)), esc(s.cidr)])) : ""),
    dos: () => [{ k: "rtb-routes", l: "ルートを編集", form: "rtb-routes", pri: true }, { k: "rtb-assoc", l: "サブネットの関連付けを編集", form: "rtb-assoc" }, { k: "delete", l: "ルートテーブルを削除", del: true }],
    del: (r) => { if (r.main) return "メインルートテーブルは削除できません。"; if (r.assoc.length) return "サブネットが関連付けられているため削除できません。先に関連付けを外します。"; S.vpc.rtbs = S.vpc.rtbs.filter((x) => x !== r); } },
  "vpc:igws": { t: "インターネットゲートウェイ", rows: () => reg(S.vpc.igws), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["インターネットゲートウェイ ID", (r) => esc(r.id)], ["状態", (r) => (r.vpc ? badge("Attached") : badge("Detached", "warn"))], ["VPC ID", (r) => esc(r.vpc ? nm(vpcOf(r.vpc)) : "-")]],
    create: ["インターネットゲートウェイの作成", "igw-create"],
    detail: (r) => kv([["インターネットゲートウェイ ID", esc(r.id)], ["状態", r.vpc ? "Attached" : "Detached"], ["VPC ID", esc(r.vpc ? nm(vpcOf(r.vpc)) : "")]]),
    dos: (r) => [r.vpc ? { k: "igw-detach", l: "VPC からデタッチ", fn: () => { r.vpc = null; return "VPC からデタッチしました"; } } : { k: "igw-attach", l: "VPC にアタッチ", form: "igw-attach", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { if (r.vpc) return "アタッチされているインターネットゲートウェイは削除できません。先にデタッチします。"; S.vpc.igws = S.vpc.igws.filter((x) => x !== r); } },
  "vpc:eips": { t: "Elastic IP アドレス", rows: () => reg(S.vpc.eips), id: (r) => r.id,
    cols: [["割り当てられた IPv4 アドレス", (r) => `<b>${esc(r.ip)}</b>`], ["割り当て ID", (r) => esc(r.id)], ["関連付け", (r) => esc(S.vpc.nats.find((n) => n.eip === r.id)?.id || S.ec2.instances.find((i) => i.id === r.inst)?.name || "-")]],
    createFn: ["Elastic IP アドレスを割り当てる", () => { allocEip(); return "Elastic IP アドレスを割り当てました"; }],
    detail: (r) => kv([["割り当て ID", esc(r.id)], ["パブリック IPv4 アドレス", esc(r.ip)]]),
    dos: (r) => [r.inst ? { k: "eip-disassoc", l: "Elastic IP アドレスの関連付けの解除", fn: () => { const i = S.ec2.instances.find((x) => x.id === r.inst); if (i) i.pub = ""; r.inst = ""; return "関連付けを解除しました"; } } : { k: "eip-assoc", l: "Elastic IP アドレスの関連付け", form: "eip-assoc", pri: true }, { k: "delete", l: "Elastic IP アドレスの解放", del: true }],
    del: (r) => { if (S.vpc.nats.some((n) => n.eip === r.id)) return "NAT ゲートウェイに関連付いているため解放できません。"; if (r.inst) return "インスタンスに関連付いているため解放できません。先に関連付けを解除します。"; S.vpc.eips = S.vpc.eips.filter((x) => x !== r); } },
  "vpc:nats": { t: "NAT ゲートウェイ", rows: () => reg(S.vpc.nats), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["NAT ゲートウェイ ID", (r) => esc(r.id)], ["接続タイプ", (r) => (r.type === "public" ? "パブリック" : "プライベート")], ["状態", () => badge("Available")], ["サブネット", (r) => esc(nm(subOf(r.subnet)))], ["Elastic IP", (r) => esc(S.vpc.eips.find((e) => e.id === r.eip)?.ip || "-")]],
    create: ["NAT ゲートウェイを作成", "nat-create"],
    detail: (r) => kv([["NAT ゲートウェイ ID", esc(r.id)], ["接続タイプ", r.type === "public" ? "パブリック" : "プライベート"], ["サブネット", esc(nm(subOf(r.subnet)))], ["VPC", esc(nm(vpcOf(r.vpc)))], ["Elastic IP", esc(S.vpc.eips.find((e) => e.id === r.eip)?.ip)], ["経路を向いているルートテーブル", esc(S.vpc.rtbs.filter((t) => t.routes.some((x) => x.target === r.id)).map((t) => t.name || t.id).join(", ") || "なし（どのルートテーブルからも使われていません）")]]),
    dos: () => [{ k: "delete", l: "NAT ゲートウェイを削除", del: true }],
    del: (r) => { S.vpc.nats = S.vpc.nats.filter((x) => x !== r); } },
  "vpc:sgs": { t: "セキュリティグループ", rows: () => reg(S.vpc.sgs), id: (r) => r.id,
    cols: [["セキュリティグループ名", (r) => `<b>${esc(r.name)}</b>`], ["セキュリティグループ ID", (r) => esc(r.id)], ["VPC ID", (r) => esc(nm(vpcOf(r.vpc)))], ["説明", (r) => esc(r.desc)], ["インバウンドルール", (r) => `${r.inb.length} 件`]],
    create: ["セキュリティグループを作成", "sg-create"],
    detail: (r) => `<h4 class="aw-h4">インバウンドルール</h4>` + mini(["タイプ", "ポート範囲", "ソース"], r.inb.map((x) => [esc(x.type), esc(x.port), srcLabel(x.src)])) + `<h4 class="aw-h4">アウトバウンドルール</h4>` + mini(["タイプ", "ポート範囲", "送信先"], r.outb.map((x) => [esc(x.type), esc(x.port), srcLabel(x.src)])),
    dos: () => [{ k: "sg-inbound", l: "インバウンドルールを編集", form: "sg-inbound", pri: true }, { k: "delete", l: "セキュリティグループを削除", del: true }],
    del: (r) => { if (r.name === "default") return "default セキュリティグループは削除できません。"; if (S.vpc.sgs.some((g) => g !== r && g.inb.some((x) => x.src.kind === "sg" && x.src.v === r.id))) return "ほかのセキュリティグループのルールから参照されているため削除できません。"; S.vpc.sgs = S.vpc.sgs.filter((x) => x !== r); } },
  "ec2:instances": { t: "インスタンス", rows: () => reg(S.ec2.instances), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["インスタンス ID", (r) => esc(r.id)], ["インスタンスの状態", (r) => (r.state === "stopped" ? badge("停止済み", "warn") : badge("実行中"))], ["インスタンスタイプ", (r) => esc(r.type)], ["アベイラビリティーゾーン", (r) => esc(subOf(r.subnet)?.az || "-")], ["パブリック IPv4 アドレス", (r) => esc(r.pub || "-")], ["IAM ロール", (r) => esc(r.profile || "-")]],
    createOff: "インスタンスを起動",
    detail: (r) => kv([["インスタンス ID", esc(r.id)], ["AMI", esc(r.ami)], ["起動テンプレート", esc(S.ec2.lts.find((l) => l.id === r.lt)?.name || "")], ["サブネット", esc(nm(subOf(r.subnet)))], ["パブリック IPv4 アドレス", esc(r.pub)], ["セキュリティグループ", esc(r.sg ? `${r.sg}（${sgOf(r.sg)?.name || ""}）` : "")], ["タグ", esc(Object.entries(r.tags || {}).map(([k, v]) => `${k} = ${v}`).join(", "))], ["IAM ロール", esc(r.profile)]]) + `<h4 class="aw-h4">ユーザーデータ</h4><pre class="aw-pre">${esc(r.ud || "（なし）")}</pre>`,
    dos: () => [{ k: "ec2-role", l: "IAM ロールを変更", form: "ec2-role" }, { k: "delete", l: "インスタンスを終了", del: true }],
    del: (r) => { S.ec2.instances = S.ec2.instances.filter((x) => x !== r); } },
  "ec2:lts": { t: "起動テンプレート", rows: () => reg(S.ec2.lts), id: (r) => r.id,
    cols: [["起動テンプレート名", (r) => `<b>${esc(r.name)}</b>`], ["起動テンプレート ID", (r) => esc(r.id)], ["デフォルトのバージョン", (r) => esc(r.ver)], ["AMI", (r) => esc(r.ami)], ["インスタンスタイプ", (r) => esc(r.type)], ["IAM インスタンスプロフィール", (r) => esc(r.profile || "-")]],
    create: ["起動テンプレートを作成", "lt-create"],
    detail: (r) => kv([["起動テンプレート ID", esc(r.id)], ["バージョン", esc(r.ver)], ["AMI", esc(r.ami)], ["インスタンスタイプ", esc(r.type)], ["セキュリティグループ", esc(r.sg ? `${r.sg}（${sgOf(r.sg)?.name || ""}）` : "")], ["IAM インスタンスプロフィール", esc(r.profile)]]) + `<h4 class="aw-h4">ユーザーデータ</h4><pre class="aw-pre">${esc(r.ud || "（なし）")}</pre>`,
    dos: () => [{ k: "ec2-launch", l: "テンプレートからインスタンスを起動", form: "ec2-launch", pri: true }, { k: "lt-edit", l: "テンプレートを変更（新しいバージョン）", form: "lt-edit" }, { k: "delete", l: "テンプレートを削除", del: true }],
    del: (r) => { if (S.ec2.asgs.some((a) => a.lt === r.id)) return "Auto Scaling グループが使っているため削除できません。"; S.ec2.lts = S.ec2.lts.filter((x) => x !== r); } },
  "ec2:lbs": { t: "ロードバランサー", rows: () => reg(S.ec2.lbs), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["タイプ", (r) => esc({ application: "application", network: "network", gateway: "gateway" }[r.type])], ["スキーム", (r) => (r.scheme === "internet-facing" ? "Internet-facing" : "Internal")], ["状態", () => badge("アクティブ")], ["アベイラビリティーゾーン", (r) => esc(Object.keys(r.map).join(", "))]],
    create: ["ロードバランサーの作成", "lb-create"],
    detail: (r) => kv([["DNS 名", `${esc(r.name)}-1234567890.${esc(r.r)}.elb.amazonaws.com`], ["スキーム", r.scheme === "internet-facing" ? "インターネット向け" : "内部"], ["VPC", esc(nm(vpcOf(r.vpc)))], ["セキュリティグループ", esc(r.sg ? `${r.sg}（${sgOf(r.sg)?.name || ""}）` : "")]]) +
      `<h4 class="aw-h4">ネットワークマッピング</h4>` + mini(["アベイラビリティーゾーン", "サブネット"], Object.entries(r.map).map(([az, s]) => [esc(az), esc(nm(subOf(s)))])) + `<h4 class="aw-h4">リスナーとルール</h4>` + mini(["プロトコル:ポート", "デフォルトアクション"], r.listeners.map((l) => [`${esc(l.proto)}:${esc(l.port)}`, `ターゲットグループ ${esc(l.tg)} に転送`])),
    dos: () => [{ k: "delete", l: "ロードバランサーを削除", del: true }],
    del: (r) => { S.ec2.lbs = S.ec2.lbs.filter((x) => x !== r); } },
  "ec2:tgs": { t: "ターゲットグループ", rows: () => reg(S.ec2.tgs), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["ターゲットタイプ", (r) => esc({ instance: "インスタンス", ip: "IP", lambda: "Lambda", alb: "Application Load Balancer" }[r.ttype])], ["プロトコル : ポート", (r) => `${esc(r.proto)} : ${esc(r.port)}`], ["VPC ID", (r) => esc(nm(vpcOf(r.vpc)))], ["ロードバランサー", (r) => esc(S.ec2.lbs.filter((l) => l.listeners.some((x) => x.tg === r.name)).map((l) => l.name).join(", ") || "なし")]],
    create: ["ターゲットグループの作成", "tg-create"],
    detail: (r) => kv([["ターゲットタイプ", esc(r.ttype)], ["プロトコル : ポート", `${esc(r.proto)} : ${esc(r.port)}`], ["ヘルスチェックパス", esc(r.hc)], ...(r.appPath ? [["（練習用の情報）アプリが成功を返すパス", esc(r.appPath)]] : []), ["登録済みターゲット", esc(S.ec2.asgs.filter((a) => a.tg === r.name).map((a) => `${a.name} が起動した ${a.des} 台`).join(", ") || (r.targets?.length ? `${r.targets.length} 台` : "0"))]]) + (r.targets?.length ? `<h4 class="aw-h4">ターゲット</h4>` + mini(["インスタンス", "ポート", "ヘルスステータス", "ステータスの詳細"], tgTargets(S, r).map((t) => [esc(t.name || t.id), esc(r.port), t.state === "healthy" ? badge("healthy") : badge("unhealthy", "ng"), esc(t.reason || "-")])) : ""),
    dos: () => [{ k: "tg-edit", l: "ヘルスチェックを編集", form: "tg-edit", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { if (S.ec2.lbs.some((l) => l.listeners.some((x) => x.tg === r.name)) || S.ec2.asgs.some((a) => a.tg === r.name)) return "ロードバランサーか Auto Scaling グループが使っているため削除できません。"; S.ec2.tgs = S.ec2.tgs.filter((x) => x !== r); } },
  "ec2:asgs": { t: "Auto Scaling グループ", rows: () => reg(S.ec2.asgs), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["起動テンプレート", (r) => esc(S.ec2.lts.find((l) => l.id === r.lt)?.name || "-")], ["インスタンス", (r) => esc(r.des)], ["希望 / 最小 / 最大", (r) => `${esc(r.des)} / ${esc(r.min)} / ${esc(r.max)}`], ["アベイラビリティーゾーン", (r) => esc([...new Set(r.subnets.map((s) => subOf(s)?.az))].join(", "))]],
    create: ["Auto Scaling グループを作成", "asg-create"],
    detail: (r) => kv([["サブネット", esc(r.subnets.map((s) => subOf(s)?.name || s).join(", "))], ["ロードバランサーのターゲットグループ", esc(r.tg || "なし")], ["ヘルスチェックのタイプ", r.elbhc ? "EC2, ELB" : "EC2"], ["動的スケーリングポリシー", r.policy ? `ターゲット追跡：${esc(METRICS[r.policy.metric])} = ${esc(r.policy.target)}` : "なし"]]),
    dos: () => [{ k: "asg-edit", l: "グループの詳細を編集", form: "asg-edit", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { S.ec2.asgs = S.ec2.asgs.filter((x) => x !== r); } },
  "s3:buckets": { t: "汎用バケット", rows: () => S.s3.buckets, id: (r) => r.name, global: true,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["AWS リージョン", (r) => `${esc(regName(r.r))} ${esc(r.r)}`], ["アクセス", (r) => (r.bpa ? "バケットとオブジェクトは非公開" : "公開される可能性あり")], ["作成日", () => "2026-12-13"]],
    create: ["バケットを作成", "s3-create"],
    detail: (r) => `<h4 class="aw-h4">プロパティ</h4>` + kv([["バケットのバージョニング", r.ver ? "有効" : "無効"], ["デフォルトの暗号化", { "SSE-S3": "Amazon S3 マネージドキーを使用したサーバー側の暗号化（SSE-S3）", "SSE-KMS": `AWS Key Management Service キーを使用したサーバー側の暗号化（SSE-KMS）・${esc(r.kms === "aws/s3" ? "aws/s3" : kmsAlias(r.kms))}`, "DSSE-KMS": "AWS KMS キーによる二層式サーバー側の暗号化（DSSE-KMS）" }[r.enc]], ["ブロックパブリックアクセス", r.bpa ? "パブリックアクセスをすべてブロック：オン" : "オフ"], ["レプリケーション", r.repl ? `${esc(r.repl.name)} → ${esc(r.repl.dest)}（${esc(regName(S.s3.buckets.find((x) => x.name === r.repl.dest)?.r))}）` : "なし"]]) + `<h4 class="aw-h4">アクセス許可：バケットポリシー</h4>` + mini(["効果", "プリンシパル", "アクション"], (r.policy || []).map((p) => [p.eff === "Deny" ? badge("Deny（拒否）", "ng") : badge("Allow（許可）"), esc(princLabel(p.pr)), esc(p.act)]), "バケットポリシーはありません") +
      `<h4 class="aw-h4">管理：ライフサイクルルール</h4>` + mini(["ライフサイクルルール名", "範囲", "現行バージョンの移行"], r.rules.map((x) => [esc(x.name), x.scope === "all" ? "バケット全体" : `プレフィックス ${esc(x.prefix)}`, x.trans.map((t) => `${esc(t.days)} 日後 → ${esc(S3_CLASSES.find((c) => c[0] === t.cls)?.[1])}`).join("<br>")])),
    dos: () => [{ k: "s3-lifecycle", l: "ライフサイクルルールを作成", form: "s3-lifecycle", pri: true }, { k: "s3-bpa", l: "ブロックパブリックアクセスを編集", form: "s3-bpa" }, { k: "s3-ver", l: "バージョニングを編集", form: "s3-ver" }, { k: "s3-enc", l: "デフォルトの暗号化を編集", form: "s3-enc" }, { k: "s3-policy", l: "バケットポリシーを編集", form: "s3-policy" }, { k: "s3-repl", l: "レプリケーションルールを作成", form: "s3-repl" }, { k: "delete", l: "バケットを削除", del: true }],
    del: (r) => { S.s3.buckets = S.s3.buckets.filter((x) => x !== r); } },
  "rds:dbs": { t: "データベース", rows: () => reg(S.rds.dbs), id: (r) => r.id,
    cols: [["DB 識別子", (r) => `<b>${esc(r.id)}</b>`], ["ロール", (r) => (r.replicaOf ? `レプリカ（${esc(r.replicaOf)}）` : "インスタンス")], ["エンジン", (r) => esc(r.engine)], ["マルチ AZ", (r) => ({ "multi-inst": "あり（インスタンス）", "multi-cluster": "あり（クラスター）", single: "なし" }[r.depl])], ["サイズ", (r) => esc(r.cls)], ["状態", () => badge("利用可能")]],
    create: ["データベースの作成", "rds-create"],
    detail: (r) => kv([["エンドポイント", `${esc(r.id)}.c1abc2def3.${esc(r.r)}.rds.amazonaws.com`], ["可用性と耐久性", { "multi-inst": "マルチ AZ DB インスタンス（スタンバイは読み取り不可）", "multi-cluster": "マルチ AZ DB クラスター", single: "単一の DB インスタンス" }[r.depl]], ["DB サブネットグループ", esc(r.group)], ["パブリックアクセス", r.pub ? "あり" : "なし"], ["VPC セキュリティグループ", esc(r.sg ? `${r.sg}（${sgOf(r.sg)?.name || ""}）` : "")], ["自動バックアップ", +r.backup > 0 ? `有効（${esc(r.backup)} 日）` : "無効"], ["認証情報", "AWS Secrets Manager で管理"], ["リードレプリカ", esc(S.rds.dbs.filter((d) => d.replicaOf === r.id).map((d) => d.id).join(", ") || "なし")]]),
    dos: () => [{ k: "rds-replica", l: "リードレプリカを作成", form: "rds-replica", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { if (S.rds.dbs.some((d) => d.replicaOf === r.id)) return "リードレプリカがあるため、この練習では先にレプリカを削除します。"; S.rds.dbs = S.rds.dbs.filter((x) => x !== r); } },
  "rds:groups": { t: "サブネットグループ", rows: () => reg(S.rds.groups), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["VPC", (r) => esc(nm(vpcOf(r.vpc)))], ["サブネット", (r) => esc(r.subnets.map((s) => subOf(s)?.name || s).join(", "))]],
    create: ["DB サブネットグループを作成", "rds-group"],
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { if (S.rds.dbs.some((d) => d.group === r.name)) return "データベースが使っているため削除できません。"; S.rds.groups = S.rds.groups.filter((x) => x !== r); } },
  "cw:alarms": { t: "アラーム", rows: () => reg(S.cw.alarms), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["状態", () => badge("OK")], ["条件", (r) => `${esc(r.metric)} ${esc(r.cmp)} ${esc(r.th)}（${esc(PERIODS[r.period])}の${esc(r.stat)}）`], ["アクション", (r) => (r.topic ? "アクションが有効" : "アクションなし")]],
    create: ["アラームの作成", "cw-alarm"],
    detail: (r) => kv([["メトリクス", `EC2 > インスタンス別メトリクス > ${esc(S.ec2.instances.find((i) => i.id === r.inst)?.name || r.inst)} > ${esc(r.metric)}`], ["条件", `${esc(r.metric)} ${esc(r.cmp)} ${esc(r.th)}`], ["統計・期間", `${esc(r.stat)}・${esc(PERIODS[r.period])}`], ["アクション", r.topic ? `${esc(STATES[r.state])}のとき SNS トピック ${esc(r.topic.split(":").pop())} に通知` : "なし"]]),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { S.cw.alarms = S.cw.alarms.filter((x) => x !== r); } },
  "sns:topics": { t: "トピック", rows: () => reg(S.sns.topics), id: (r) => r.arn,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["タイプ", (r) => (r.type === "fifo" ? "FIFO" : "スタンダード")], ["ARN", (r) => esc(r.arn)]],
    create: ["トピックの作成", "sns-topic"],
    detail: (r) => kv([["ARN", esc(r.arn)], ["タイプ", r.type === "fifo" ? "FIFO" : "スタンダード"]]) + `<h4 class="aw-h4">サブスクリプション</h4>` + mini(["エンドポイント", "プロトコル", "ステータス"], S.sns.subs.filter((s) => s.topic === r.arn).map((s) => [esc(s.ep), esc(PROTOS[s.proto]), s.status === "confirmed" ? badge("確認済み") : badge("確認保留中", "warn")])),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { S.sns.topics = S.sns.topics.filter((x) => x !== r); S.sns.subs = S.sns.subs.filter((s) => s.topic !== r.arn); } },
  "sns:subs": { t: "サブスクリプション", rows: () => reg(S.sns.subs), id: (r) => r.id,
    cols: [["ID", (r) => `<b>${esc(r.status === "confirmed" ? r.id : "確認保留中")}</b>`], ["エンドポイント", (r) => esc(r.ep)], ["ステータス", (r) => (r.status === "confirmed" ? badge("確認済み") : badge("確認保留中", "warn"))], ["プロトコル", (r) => esc(PROTOS[r.proto])], ["トピック", (r) => esc(r.topic.split(":").pop())]],
    create: ["サブスクリプションの作成", "sns-sub"],
    detail: (r) => kv([["トピック ARN", esc(r.topic)], ["プロトコル", esc(PROTOS[r.proto])], ["エンドポイント", esc(r.ep)], ["ステータス", r.status === "confirmed" ? "確認済み" : "確認保留中（受信者が確認リンクを押すまで通知は届きません）"]]),
    dos: (r) => [...(r.status !== "confirmed" ? [{ k: "sns-confirm", l: "確認リンクを開く（練習）", pri: true, fn: () => { r.status = "confirmed"; return "サブスクリプションを確認しました（本物では、受信者がメールのリンクを押します）"; } }] : []), { k: "delete", l: "削除", del: true }],
    del: (r) => { S.sns.subs = S.sns.subs.filter((x) => x !== r); } },
  "budgets:list": { t: "予算", rows: () => S.budgets, id: (r) => r.name, global: true,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["タイプ", (r) => esc(BTYPES[r.type])], ["期間", (r) => esc(r.period)], ["予算額", (r) => `${esc(r.amount)} USD`], ["アラート", (r) => `${r.alerts.length} 件`]],
    create: ["予算を作成", "budget-create"],
    detail: (r) => kv([["予算のタイプ", esc(BTYPES[r.type])], ["期間", esc(r.period)], ["予算更新のタイプ", esc(r.renew)], ["予算額", `${esc(r.amount)} USD（${esc(r.method)}）`]]) + `<h4 class="aw-h4">アラート</h4>` + mini(["しきい値", "トリガー", "Eメール受信者"], r.alerts.map((a) => [`予算額の ${esc(a.th)}%`, a.kind === "actual" ? "実際" : "予測", esc(a.email)])),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { S.budgets = S.budgets.filter((x) => x !== r); } },

  "vpc:endpoints": { t: "エンドポイント", rows: () => reg(S.vpc.endpoints), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["エンドポイント ID", (r) => esc(r.id)], ["サービス名", (r) => esc(r.svcName)], ["エンドポイントタイプ", (r) => (r.kind === "gateway" ? "Gateway" : "Interface")], ["状態", () => badge("使用可能")], ["VPC ID", (r) => esc(nm(vpcOf(r.vpc)))]],
    create: ["エンドポイントを作成", "vpce-create"],
    detail: (r) => kv([["エンドポイント ID", esc(r.id)], ["サービス名", esc(r.svcName)], ["タイプ", r.kind === "gateway" ? "Gateway" : "Interface"], ["VPC", esc(nm(vpcOf(r.vpc)))]]) + (r.kind === "gateway" ? `<h4 class="aw-h4">関連付けたルートテーブル（S3・DynamoDB 向けの経路が入ります）</h4>` + mini(["ルートテーブル"], r.rtbs.map((t) => [esc(S.vpc.rtbs.find((x) => x.id === t)?.name || t)])) : `<h4 class="aw-h4">サブネット（ネットワークインターフェイスを作ります）</h4>` + mini(["サブネット"], r.subnets.map((t) => [esc(nm(subOf(t)))]))),
    dos: () => [{ k: "delete", l: "エンドポイントを削除", del: true }],
    del: (r) => { S.vpc.endpoints = S.vpc.endpoints.filter((x) => x !== r); S.vpc.rtbs.forEach((t) => (t.routes = t.routes.filter((x) => x.target !== r.id))); } },
  "ec2:snaps": { t: "スナップショット", rows: () => reg(S.ec2.snaps), id: (r) => r.id,
    cols: [["スナップショット ID", (r) => `<b>${esc(r.id)}</b>`], ["説明", (r) => esc(r.desc)], ["ボリューム ID", (r) => esc(r.vol)], ["ボリュームの状態", (r) => (r.volGone ? badge("削除済み", "warn") : badge("使用中"))], ["作成日", (r) => `${esc(r.days)} 日前`]],
    createOff: "スナップショットを作成",
    detail: (r) => kv([["スナップショット ID", esc(r.id)], ["説明", esc(r.desc)], ["ボリューム ID", esc(r.vol)], ["元のボリューム", r.volGone ? "削除済み（このスナップショットだけが残っています）" : "使用中"], ["作成日", `${esc(r.days)} 日前`]]),
    dos: () => [{ k: "delete", l: "スナップショットを削除", del: true }],
    del: (r) => { S.ec2.snaps = S.ec2.snaps.filter((x) => x !== r); } },
  "lambda:fns": { t: "関数", rows: () => reg(S.lambda.fns), id: (r) => r.name,
    cols: [["関数名", (r) => `<b>${esc(r.name)}</b>`], ["ランタイム", (r) => esc(r.runtime)], ["タイムアウト", (r) => `${esc(r.timeout)} 秒`], ["メモリ", (r) => `${esc(r.mem)} MB`], ["VPC", (r) => (r.subnets.length ? "あり" : "なし")]],
    create: ["関数を作成", "fn-create"],
    detail: (r) => kv([["関数 ARN", `arn:aws:lambda:${esc(r.r)}:${ACCOUNT}:function:${esc(r.name)}`], ["説明", esc(r.desc)], ["ランタイム", esc(r.runtime)], ["実行ロール", esc(r.role)], ["タイムアウト", `${esc(r.timeout)} 秒`], ["メモリ", `${esc(r.mem)} MB`], ["環境変数", r.env ? `TABLE_NAME = ${esc(r.env)}` : ""], ["VPC", esc(r.vpc ? nm(vpcOf(r.vpc)) : "なし")], ["サブネット", esc(r.subnets.map((x) => subOf(x)?.name || x).join(", "))], ["セキュリティグループ", esc(r.sg ? `${r.sg}（${sgOf(r.sg)?.name || ""}）` : "")]]) + (r.ext || r.writes ? `<h4 class="aw-h4">最近の実行ログ（CloudWatch Logs）</h4><pre class="aw-pre">${esc(fnLog(S, r))}</pre>` : ""),
    dos: () => [{ k: "fn-edit", l: "設定を編集", form: "fn-edit", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { if (S.apigw.apis.some((a) => a.routes.some((x) => x.fn === r.name))) return "API Gateway の API が使っているため、この練習では先に API を削除します。"; S.lambda.fns = S.lambda.fns.filter((x) => x !== r); } },
  "apigw:apis": { t: "API", rows: () => reg(S.apigw.apis), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["プロトコル", (r) => ({ http: "HTTP", rest: "REST" }[r.kind])], ["認可", (r) => ({ none: "なし", iam: "IAM", jwt: "JWT" }[r.auth])], ["ルート", (r) => `${r.routes.length} 件`]],
    create: ["API を作成", "api-create"],
    detail: (r) => kv([["API の種類", ({ http: "HTTP API", rest: "REST API" }[r.kind])], ["認可", ({ none: "なし（誰でも呼べます）", iam: "IAM 認可", jwt: "JWT オーソライザー" }[r.auth])]]) + `<h4 class="aw-h4">ルート</h4>` + mini(["メソッド", "パス", "統合（Lambda 関数）"], r.routes.map((x) => [esc(x.method), esc(x.path), esc(x.fn)])),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { S.apigw.apis = S.apigw.apis.filter((x) => x !== r); } },
  "ddb:tables": { t: "テーブル", rows: () => reg(S.ddb.tables), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["状態", () => badge("アクティブ")], ["パーティションキー", (r) => esc(`${r.pk}（${{ S: "文字列", N: "数値", B: "バイナリ" }[r.pkt]}）`)], ["キャパシティーモード", (r) => (r.mode === "ondemand" ? "オンデマンド" : "プロビジョンド")]],
    create: ["テーブルの作成", "ddb-create"],
    detail: (r) => kv([["テーブル ARN", `arn:aws:dynamodb:${esc(r.r)}:${ACCOUNT}:table/${esc(r.name)}`], ["パーティションキー", esc(`${r.pk}（${{ S: "文字列", N: "数値", B: "バイナリ" }[r.pkt]}）`)], ["ソートキー", esc(r.sk || "なし")], ["キャパシティーモード", r.mode === "ondemand" ? "オンデマンド" : `プロビジョンド（読み取り ${esc(r.rcu)}・書き込み ${esc(r.wcu)}）`], ["ポイントインタイムリカバリ（PITR）", r.pitr ? "オン" : "オフ"]]),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { S.ddb.tables = S.ddb.tables.filter((x) => x !== r); } },
  "sqs:queues": { t: "キュー", rows: () => reg(S.sqs.queues), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["タイプ", (r) => (r.type === "fifo" ? "FIFO" : "標準")], ["可視性タイムアウト", (r) => `${esc(r.vt)} 秒`], ["受信メッセージの待機時間", (r) => `${esc(r.wait)} 秒`], ["デッドレターキュー", (r) => esc(r.dlq || "なし")]],
    create: ["キューを作成", "sqs-create"],
    detail: (r) => kv([["ARN", esc(r.arn)], ["URL", `https://sqs.${esc(r.r)}.amazonaws.com/${ACCOUNT}/${esc(r.name)}`], ["タイプ", r.type === "fifo" ? "FIFO" : "標準"], ["可視性タイムアウト", `${esc(r.vt)} 秒`], ["受信メッセージの待機時間", `${esc(r.wait)} 秒${+r.wait > 0 ? "（ロングポーリング）" : "（ショートポーリング）"}`], ["デッドレターキュー", r.dlq ? `${esc(r.dlq)}（最大受信数 ${esc(r.maxr)}）` : "なし"]]) + `<h4 class="aw-h4">アクセスポリシー（メッセージの送信を許可する相手）</h4>` + mini(["送信を許可する SNS トピック"], (r.allow || []).map((a) => [a === "*" ? badge("すべての送信元（非推奨）", "ng") : esc(a)]), "許可なし（このキューは、SNS からのメッセージを受け付けません）"),
    dos: () => [{ k: "sqs-edit", l: "キューを編集", form: "sqs-edit", pri: true }, { k: "sqs-policy", l: "アクセスポリシーを編集", form: "sqs-policy" }, { k: "delete", l: "削除", del: true }],
    del: (r) => { if (S.sqs.queues.some((q) => q.dlq === r.name)) return "デッドレターキューとして使われているため削除できません。"; if (S.sns.subs.some((s) => s.ep === r.arn)) return "SNS のサブスクリプションが使っているため、この練習では先にサブスクリプションを削除します。"; S.sqs.queues = S.sqs.queues.filter((x) => x !== r); } },
  "kms:keys": { t: "カスタマー管理型のキー", rows: () => reg(S.kms.keys), id: (r) => r.id,
    cols: [["エイリアス", (r) => `<b>${esc(r.alias)}</b>`], ["キー ID", (r) => esc(r.id)], ["ステータス", () => badge("有効")], ["キーのスペック", (r) => (r.type === "symmetric" ? "SYMMETRIC_DEFAULT" : "RSA_2048")], ["自動キーローテーション", (r) => (r.rot ? "有効" : "無効")]],
    create: ["キーを作成", "kms-create"],
    detail: (r) => kv([["ARN", `arn:aws:kms:${esc(r.r)}:${ACCOUNT}:key/${esc(r.id)}`], ["エイリアス", esc(r.alias)], ["説明", esc(r.desc)], ["キーの使用法", r.usage === "encrypt-decrypt" ? "暗号化と復号" : "署名と検証"], ["自動キーローテーション", r.rot ? "有効" : "無効"]]) + `<h4 class="aw-h4">キー管理者</h4>` + mini(["ロール"], r.admins.map((a) => [esc(a)]), "なし") + `<h4 class="aw-h4">キーユーザー</h4>` + mini(["ロール"], r.users.map((a) => [esc(a)]), "なし"),
    dos: () => [{ k: "kms-rot", l: "キーのローテーションを編集", form: "kms-rot", pri: true }, { k: "delete", l: "キーを削除", del: true }],
    del: (r) => { if (S.s3.buckets.some((b) => b.kms === r.id) || S.backup.vaults.some((v) => v.key === r.id)) return "S3 バケットまたはバックアップボールトが使っているため削除できません。"; S.kms.keys = S.kms.keys.filter((x) => x !== r); } },
  "backup:plans": { t: "バックアッププラン", rows: () => reg(S.backup.plans), id: (r) => r.name,
    cols: [["バックアッププラン名", (r) => `<b>${esc(r.name)}</b>`], ["ルール", (r) => `${r.rules.length} 件`], ["リソースの割り当て", (r) => (r.assign ? esc(`タグ ${r.assign.k} = ${r.assign.v}`) : "なし")]],
    create: ["バックアッププランを作成", "backup-plan"],
    detail: (r) => `<h4 class="aw-h4">バックアップルール</h4>` + mini(["ルール名", "頻度", "保持期間", "ボールト", "別リージョンへのコピー"], r.rules.map((x) => [esc(x.name), esc({ daily: "毎日", weekly: "毎週", monthly: "毎月" }[x.freq]), `${esc(x.ret)} 日`, esc(x.vault), esc(x.copy ? regName(x.copy) : "なし")])) + `<h4 class="aw-h4">リソースの割り当て</h4>` + (r.assign ? kv([["割り当て名", esc(r.assign.name)], ["タグ", esc(`${r.assign.k} = ${r.assign.v}`)]]) : "<p class=\"aw-empty\">なし</p>") + `<h4 class="aw-h4">保護されるリソース（タグに一致する EC2 インスタンス）</h4>` + mini(["インスタンス", "インスタンス ID"], backupTargets(S, r).map((i) => [esc(i.name), esc(i.id)]), "対象のリソースがありません"),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { S.backup.plans = S.backup.plans.filter((x) => x !== r); } },
  "backup:vaults": { t: "バックアップボールト", rows: () => reg(S.backup.vaults), id: (r) => r.name,
    cols: [["ボールト名", (r) => `<b>${esc(r.name)}</b>`], ["暗号化キー", (r) => esc(r.key === "aws/backup" ? "aws/backup（AWS マネージドキー）" : kmsAlias(r.key))], ["復旧ポイント", () => "0"]],
    create: ["バックアップボールトを作成", "backup-vault"],
    detail: (r) => kv([["ARN", `arn:aws:backup:${esc(r.r)}:${ACCOUNT}:backup-vault:${esc(r.name)}`], ["暗号化キー", esc(r.key === "aws/backup" ? "aws/backup（AWS マネージドキー）" : kmsAlias(r.key))]]),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { if (S.backup.plans.some((p) => p.rules.some((x) => x.vault === r.name))) return "バックアッププランが使っているため削除できません。"; S.backup.vaults = S.backup.vaults.filter((x) => x !== r); } },
  "efs:fs": { t: "ファイルシステム", rows: () => reg(S.efs.fs), id: (r) => r.id,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["ファイルシステム ID", (r) => esc(r.id)], ["暗号化", (r) => (r.enc ? "有効" : "無効")], ["パフォーマンスモード", (r) => (r.perf === "general" ? "汎用" : "Max I/O")], ["マウントターゲット", (r) => `${r.mounts.length} 件`], ["状態", () => badge("利用可能")]],
    create: ["ファイルシステムを作成", "efs-create"],
    detail: (r) => kv([["ファイルシステム ID", esc(r.id)], ["DNS 名", `${esc(r.id)}.efs.${esc(r.r)}.amazonaws.com`], ["保存時の暗号化", r.enc ? "有効" : "無効"], ["VPC", esc(nm(vpcOf(r.vpc)))]]) + `<h4 class="aw-h4">ネットワーク：マウントターゲット</h4>` + mini(["アベイラビリティーゾーン", "サブネット", "セキュリティグループ", "状態"], r.mounts.map((m) => [esc(m.az), esc(nm(subOf(m.subnet))), esc(`${m.sg}（${sgOf(m.sg)?.name || ""}）`), badge("利用可能")]), "マウントターゲットがありません"),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { S.efs.fs = S.efs.fs.filter((x) => x !== r); } },
  "r53:zones": { t: "ホストゾーン", rows: () => S.r53.zones, id: (r) => r.id, global: true,
    cols: [["ホストゾーン名", (r) => `<b>${esc(r.name)}</b>`], ["タイプ", () => "パブリックホストゾーン"], ["レコード数", (r) => esc(r.recs.length)], ["ホストゾーン ID", (r) => esc(r.id)]],
    createOff: "ホストゾーンの作成",
    detail: (r) => `<h4 class="aw-h4">レコード</h4>` + mini(["レコード名", "タイプ", "ルーティングポリシー", "レコード ID", "値", "TTL（秒）", "ヘルスチェック"], r.recs.map((x) => [esc(x.name), esc(x.type), esc(x.policy === "failover" ? `フェイルオーバー（${x.fo === "primary" ? "プライマリ" : "セカンダリ"}）` : { simple: "シンプル", weighted: "加重", latency: "レイテンシー", geo: "地理的" }[x.policy]), esc(x.sid || "-"), esc(x.value), esc(x.ttl), esc(S.r53.hcs.find((h) => h.id === x.hc)?.name || "-")])),
    dos: () => [{ k: "r53-record", l: "レコードを作成", form: "r53-record", pri: true }, { k: "r53-recdel", l: "レコードを削除", form: "r53-recdel" }] },
  "r53:hcs": { t: "ヘルスチェック", rows: () => S.r53.hcs, id: (r) => r.id, global: true,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["ステータス", (r) => (hcOk(S, r) ? badge("正常") : badge("異常", "ng"))], ["モニタリング対象", (r) => esc(`${r.proto}://${r.ep}:${r.port}${r.proto === "TCP" ? "" : r.path}`)], ["ヘルスチェック ID", (r) => esc(r.id)]],
    create: ["ヘルスチェックを作成", "r53-hc"],
    detail: (r) => kv([["プロトコル", esc(r.proto)], ["エンドポイント", esc(r.ep)], ["ポート", esc(r.port)], ["パス", esc(r.proto === "TCP" ? "" : r.path)]]),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { if (S.r53.zones.some((z) => z.recs.some((x) => x.hc === r.id))) return "レコードが使っているため削除できません。"; S.r53.hcs = S.r53.hcs.filter((x) => x !== r); } },
  "cf:dists": { t: "ディストリビューション", rows: () => S.cf.dists, id: (r) => r.id, global: true,
    cols: [["ID", (r) => `<b>${esc(r.id)}</b>`], ["ドメイン名", (r) => esc(r.domain)], ["オリジン", (r) => esc(`${r.origin}.s3.${TOKYO}.amazonaws.com`)], ["オリジンアクセス", (r) => (r.oac === "oac" ? "OAC" : "パブリック")], ["状態", () => badge("有効")]],
    create: ["ディストリビューションを作成", "cf-create"],
    detail: (r) => { const st = cfStatus(S, r); return kv([["ARN", `arn:aws:cloudfront::${ACCOUNT}:distribution/${esc(r.id)}`], ["ドメイン名", esc(r.domain)], ["オリジン", esc(r.origin)], ["オリジンアクセス", r.oac === "oac" ? "Origin access control settings（OAC）" : "パブリック（OAC なし）"], ["ビューワープロトコルポリシー", esc({ "allow-all": "HTTP and HTTPS", redirect: "Redirect HTTP to HTTPS", https: "HTTPS only" }[r.viewer])], ["デフォルトルートオブジェクト", esc(r.root)], ["動作確認（練習）：" + esc(r.domain + "/" + (r.root || "")), st.ok ? badge(st.code) : badge(st.code, "ng")]]); },
    dos: () => [{ k: "cf-origin", l: "オリジンアクセスを編集", form: "cf-origin", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { S.cf.dists = S.cf.dists.filter((x) => x !== r); } },
  "orgs:accts": { t: "AWS アカウント", rows: () => S.orgs.accts, id: (r) => r.id, global: true, ro: true,
    cols: [["アカウント名", (r) => `<b>${esc(r.name)}</b>`], ["アカウント ID", (r) => esc(r.id)], ["Eメール", (r) => esc(r.email)], ["所属", (r) => esc(S.orgs.ous.find((o) => o.id === r.ou)?.name || "-")], ["状態", () => badge("アクティブ")]], createOff: "AWS アカウントを追加" },
  "orgs:ous": { t: "組織構造", rows: () => S.orgs.ous, id: (r) => r.id, global: true,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["ID", (r) => esc(r.id)], ["アタッチされた SCP", (r) => esc(r.scps.map((id) => S.orgs.scps.find((p) => p.id === id)?.name || id).join(", ") || "なし")]],
    detail: (r) => `<h4 class="aw-h4">アカウント</h4>` + mini(["アカウント名", "アカウント ID"], S.orgs.accts.filter((a) => a.ou === r.id).map((a) => [esc(a.name), esc(a.id)])) + `<h4 class="aw-h4">ポリシー：アタッチされた SCP</h4>` + mini(["名前", "タイプ"], r.scps.map((id) => { const p = S.orgs.scps.find((x) => x.id === id); return [esc(p?.name || id), p?.type === "aws" ? "AWS 管理" : "カスタマー管理"]; }), "なし"),
    dos: () => [{ k: "ou-scps", l: "SCP をアタッチ/デタッチ", form: "ou-scps", pri: true }] },
  "orgs:scps": { t: "サービスコントロールポリシー", rows: () => S.orgs.scps, id: (r) => r.id, global: true,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["タイプ", (r) => (r.type === "aws" ? "AWS 管理" : "カスタマー管理")], ["説明", (r) => esc(r.desc)]],
    create: ["ポリシーを作成", "scp-create"],
    detail: (r) => kv([["ポリシー ID", esc(r.id)], ["説明", esc(r.desc)], ...(r.type !== "aws" ? [["動作", "許可するリージョン以外での操作を拒否（Deny）"], ["許可するリージョン", esc(r.regions.join(", "))], ["グローバルサービスの除外", r.glob ? "あり（IAM・CloudFront・Route 53 など）" : "なし"]] : [])]),
    dos: (r) => [...(r.type !== "aws" ? [{ k: "delete", l: "削除", del: true }] : [])],
    del: (r) => { if (S.orgs.ous.some((o) => o.scps.includes(r.id))) return "ポリシーがアタッチされているため削除できません。先にデタッチします。"; S.orgs.scps = S.orgs.scps.filter((x) => x !== r); } },
};
/* ---------- 第2弾（お題31〜42）で足した画面 ---------- */
const s3PathLabel = (s) => (isPublicSubnet(S, s) ? "インターネットゲートウェイ経由（パブリックサブネット）" : { endpoint: "ゲートウェイ型エンドポイント経由（NAT を通りません）", nat: "NAT ゲートウェイ経由（インターネット側を通ります）", none: "届きません（NAT もエンドポイントもありません）" }[s3Path(S, s)]);
const presignHTML = (b) => {
  if (!b.presign) return ""; const p = b.presign, res = presignResult(S, b);
  return `<h4 class="aw-h4">署名付き URL のテスト（アプリが発行したリンクを、利用者が開いたとき）</h4>` + kv([["URL を発行するロール", esc(p.role)], ["URL の有効期限", `${esc(p.exp)} 分`], ["利用者がリンクを開くまでの時間（練習用の想定）", `${esc(p.after)} 分`], ["結果", badge(res.code, res.ok ? "ok" : "ng")]]);
};
Object.assign(PAGES, {
  "secrets:list": { t: "シークレット", rows: () => reg(S.secrets.items), id: (r) => r.name,
    cols: [["シークレット名", (r) => `<b>${esc(r.name)}</b>`], ["タイプ", (r) => esc(r.type === "rds" ? "RDS データベースの認証情報" : "その他")], ["暗号化キー", (r) => esc(kmsAlias(r.key))], ["ローテーション", (r) => (r.rot ? `有効（${esc(r.days)} 日ごと）` : "無効")]],
    create: ["新しいシークレットを保存する", "secret-create"],
    detail: (r) => kv([["シークレットの ARN", `arn:aws:secretsmanager:${esc(r.r)}:${ACCOUNT}:secret:${esc(r.name)}-AbCdEf`], ["タイプ", "RDS データベースの認証情報"], ["データベース", esc(r.db)], ["ユーザー名", esc(r.user)], ["暗号化キー", esc(kmsAlias(r.key))], ["自動ローテーション", r.rot ? `有効（${esc(r.days)} 日ごと）` : "無効（パスワードは、自分で変えない限り、同じまま）"], ["ローテーション関数", r.rot ? "AWS が作成した RDS 用の関数（練習用）" : ""]]) + `<h4 class="aw-h4">アプリからの読み方（イメージ）</h4><pre class="aw-pre">${esc(`secret = secrets_client.get_secret_value(SecretId="${r.name}")\n# パスワードはコードや設定ファイルに書かず、実行時にここから取る`)}</pre>`,
    dos: () => [{ k: "secret-rot", l: "ローテーションを編集", form: "secret-rot", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { S.secrets.items = S.secrets.items.filter((x) => x !== r); } },
  "waf:acls": { t: "Web ACL", rows: () => reg(S.waf.acls), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["スコープ", (r) => (r.scope === "regional" ? "リージョン（ALB など）" : "CloudFront（グローバル）")], ["デフォルトアクション", (r) => (r.def === "allow" ? "許可（Allow）" : "ブロック（Block）")], ["ルール", (r) => `${r.groups.length + (r.rate ? 1 : 0)} 件`], ["関連付けたリソース", (r) => esc(r.assoc.join(", ") || "なし")]],
    create: ["Web ACL を作成", "waf-create"],
    detail: (r) => kv([["スコープ", r.scope === "regional" ? `リージョン（${esc(regName(r.r))}）` : "CloudFront（グローバル）"], ["デフォルトアクション", r.def === "allow" ? "許可（どのルールにも当たらないリクエストを通す）" : "ブロック（どのルールにも当たらないリクエストも止める）"]]) + `<h4 class="aw-h4">ルール（上から順に評価）</h4>` + mini(["ルール名", "種類", "アクション"], [...r.groups.map((g) => [esc(g), "マネージドルールグループ", "ルールグループ内の設定に従う"]), ...(r.rate ? [["rate-limit", `レートベース（同じ IP から 5 分間に ${esc(r.rate.limit)} リクエスト）`, r.rate.action === "block" ? badge("ブロック", "ng") : badge("カウント（止めない）", "warn")]] : [])], "ルールがありません（デフォルトアクションだけが働きます）") + `<h4 class="aw-h4">関連付けたリソース</h4>` + mini(["ロードバランサー"], r.assoc.map((a) => [esc(a)]), "なし（Web ACL は、リソースに関連付けて初めて効きます）"),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { S.waf.acls = S.waf.acls.filter((x) => x !== r); } },
  "ecache:clusters": { t: "キャッシュ", rows: () => reg(S.ecache.clusters), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["エンジン", (r) => esc(ENGINES[r.engine])], ["状態", () => badge("使用可能")], ["ノードタイプ", (r) => esc(r.node)], ["Multi-AZ", (r) => (r.multiAz ? "有効" : "無効")], ["VPC", (r) => esc(nm(vpcOf(r.vpc)))]],
    create: ["キャッシュを作成", "ecache-create"],
    detail: (r) => kv([["プライマリエンドポイント（イメージ）", `${esc(r.name)}.abc123.apne1.cache.amazonaws.com:${r.engine === "memcached" ? "11211" : "6379"}`], ["エンジン", esc(ENGINES[r.engine])], ["ノードタイプ", esc(r.node)], ["Multi-AZ（自動フェイルオーバー）", r.multiAz ? "有効" : r.engine === "memcached" ? "なし（Memcached にはレプリカがありません）" : "無効"], ["転送中の暗号化", r.encTransit ? "有効" : "無効"], ["保存時の暗号化", r.encRest ? "有効" : "無効"], ["VPC", esc(nm(vpcOf(r.vpc)))], ["セキュリティグループ", esc(r.sg ? `${r.sg}（${sgOf(r.sg)?.name || ""}）` : "")]]) + `<h4 class="aw-h4">サブネットグループ</h4>` + mini(["サブネット", "アベイラビリティーゾーン", "種類"], r.subnets.map((id) => subOf(id)).filter(Boolean).map((s) => [esc(nm(s)), esc(s.az), isPublicSubnet(S, s) ? badge("パブリック", "warn") : badge("プライベート")])),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { S.ecache.clusters = S.ecache.clusters.filter((x) => x !== r); } },
  "trail:trails": { t: "証跡", rows: () => reg(S.trail.trails), id: (r) => r.name,
    cols: [["名前", (r) => `<b>${esc(r.name)}</b>`], ["すべてのリージョンに適用", (r) => (r.allr ? "はい" : "いいえ")], ["S3 バケット", (r) => esc(r.bucket)], ["ログファイルの検証", (r) => (r.valid ? "有効" : "無効")], ["ログ記録", () => badge("ログ記録中")]],
    create: ["証跡を作成", "trail-create"],
    detail: (r) => kv([["証跡名", esc(r.name)], ["適用範囲", r.allr ? "すべてのリージョン" : `このリージョン（${esc(regName(r.r))}）だけ`], ["管理イベント", { all: "読み取り・書き込み（すべて）", read: "読み取りのみ", write: "書き込みのみ" }[r.events]], ["保存先の S3 バケット", esc(r.bucket)], ["ログファイルの検証", r.valid ? "有効（ダイジェストファイルが作られ、改ざんを確かめられます）" : "無効（ログが書き換えられても、気づけません）"]]),
    dos: () => [{ k: "trail-edit", l: "証跡を編集", form: "trail-edit", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { S.trail.trails = S.trail.trails.filter((x) => x !== r); } },
  "vpc:peerings": { t: "ピアリング接続", rows: () => reg(S.vpc.peerings), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["ピアリング接続 ID", (r) => esc(r.id)], ["ステータス", (r) => (r.status === "active" ? badge("アクティブ") : badge("承認待ち（pending-acceptance）", "warn"))], ["リクエスタの VPC", (r) => esc(nm(vpcOf(r.req)))], ["アクセプタの VPC", (r) => esc(nm(vpcOf(r.acc)))], ["CIDR（リクエスタ ⇔ アクセプタ）", (r) => `${esc(vpcOf(r.req)?.cidr)} ⇔ ${esc(vpcOf(r.acc)?.cidr)}`]],
    create: ["ピアリング接続を作成", "pcx-create"],
    detail: (r) => { const ps = peerPairs(S, r), ok = ps.length > 0 && ps.every((x) => x.fwd && x.back); return kv([["ピアリング接続 ID", esc(r.id)], ["ステータス", r.status === "active" ? "アクティブ" : "承認待ち（承認するまで、通信できません）"], ["リクエスタの VPC", esc(nm(vpcOf(r.req)))], ["アクセプタの VPC", esc(nm(vpcOf(r.acc)))], ["疎通テストの結果（練習用）", ok ? badge("通信できます") : badge("通信できません", "ng")]]) + `<h4 class="aw-h4">疎通テスト（プライベートサブネット同士。送信元のルートテーブルに、相手の CIDR → このピアリング接続 の経路があるか）</h4>` + mini(["サブネット（リクエスタ側 ⇔ アクセプタ側）", "往路（→）", "復路（←）"], ps.map((x) => [`${esc(nm(x.a))} ⇔ ${esc(nm(x.b))}`, x.fwd ? badge("OK") : badge("経路なし", "ng"), x.back ? badge("OK") : badge("経路なし", "ng")]), "テストできるサブネットがありません"); },
    dos: (r) => [...(r.status === "pending-acceptance" ? [{ k: "pcx-accept", l: "リクエストを承認", pri: true, fn: () => { r.status = "active"; return "ピアリング接続を承認しました（ルートテーブルに経路を入れるまで、通信はできません）"; } }] : []), { k: "delete", l: "削除", del: true }],
    del: (r) => { S.vpc.peerings = S.vpc.peerings.filter((x) => x !== r); } },
  "ec2:vols": { t: "ボリューム", rows: () => reg(S.ec2.vols), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["ボリューム ID", (r) => esc(r.id)], ["サイズ", (r) => `${esc(r.size)} GiB`], ["暗号化", (r) => (r.enc ? badge("暗号化済み") : badge("暗号化なし", "warn"))], ["アベイラビリティーゾーン", (r) => esc(r.az)], ["状態", (r) => (r.inst ? badge("使用中") : badge("利用可能", "warn"))], ["アタッチ先", (r) => esc(S.ec2.instances.find((i) => i.id === r.inst)?.name || r.inst || "-")]],
    createOff: "ボリュームを作成",
    detail: (r) => kv([["ボリューム ID", esc(r.id)], ["サイズ", `${esc(r.size)} GiB`], ["アベイラビリティーゾーン", esc(r.az)], ["暗号化", r.enc ? `はい（KMS キー：${esc(kmsAlias(r.kms || "aws/ebs"))}）` : "いいえ"], ["アタッチ先", esc(S.ec2.instances.find((i) => i.id === r.inst)?.name || "なし（利用可能）")]]) + (r.enc ? "" : `<p class="aw-info warn">このボリュームは暗号化されていません。EBS では、すでにあるボリュームの設定を、あとから「暗号化」に変える操作はありません。</p>`),
    dos: (r) => [{ k: "vol-snap", l: "スナップショットを作成", pri: true, fn: () => { S.ec2.snaps.push({ id: newId("snap"), desc: `Snapshot of ${r.id}`, vol: r.id, volGone: false, days: 0, enc: r.enc, size: r.size, r: r.r }); return "スナップショットを作成しました"; } }, r.inst ? { k: "vol-detach", l: "ボリュームのデタッチ", fn: () => { r.inst = ""; return "ボリュームをデタッチしました"; } } : { k: "vol-attach", l: "ボリュームのアタッチ", form: "vol-attach" }, { k: "delete", l: "ボリュームを削除", del: true }],
    del: (r) => { if (r.inst) return "インスタンスにアタッチされているボリュームは、削除できません。先にデタッチします。"; S.ec2.vols = S.ec2.vols.filter((x) => x !== r); S.ec2.snaps.forEach((s) => { if (s.vol === r.id) s.volGone = true; }); } },
  "ec2:snaps": { t: "スナップショット", rows: () => reg(S.ec2.snaps), id: (r) => r.id,
    cols: [["スナップショット ID", (r) => `<b>${esc(r.id)}</b>`], ["説明", (r) => esc(r.desc)], ["ボリューム ID", (r) => esc(r.vol)], ["ボリュームの状態", (r) => (r.volGone ? badge("削除済み", "warn") : badge("使用中"))], ["暗号化", (r) => (r.enc === undefined ? "-" : r.enc ? badge("暗号化済み") : badge("暗号化なし", "warn"))], ["作成日", (r) => `${esc(r.days)} 日前`]],
    createOff: "スナップショットを作成",
    detail: (r) => kv([["スナップショット ID", esc(r.id)], ["説明", esc(r.desc)], ["ボリューム ID", esc(r.vol)], ["元のボリューム", r.volGone ? "削除済み（このスナップショットだけが残っています）" : "使用中"], ["暗号化", r.enc === undefined ? "" : r.enc ? "はい" : "いいえ"], ["作成日", `${esc(r.days)} 日前`]]),
    dos: () => [{ k: "snap-copy", l: "スナップショットのコピー", form: "snap-copy", pri: true }, { k: "snap-vol", l: "スナップショットからボリュームを作成", form: "snap-vol" }, { k: "delete", l: "スナップショットを削除", del: true }],
    del: (r) => { S.ec2.snaps = S.ec2.snaps.filter((x) => x !== r); } },
  "iam:cpols": { t: "カスタマー管理ポリシー", rows: () => S.iam.pols, id: (r) => r.name, global: true,
    cols: [["ポリシー名", (r) => `<b>${esc(r.name)}</b>`], ["タイプ", () => "カスタマー管理"], ["使用中のロール", (r) => esc(S.iam.roles.filter((x) => x.policies.includes(r.name)).map((x) => x.name).join(", ") || "-")], ["ステートメント", (r) => `${r.st.length} 件`]],
    create: ["ポリシーを作成", "cpol-create"],
    detail: (r) => kv([["ポリシーの ARN", `arn:aws:iam::${ACCOUNT}:policy/${esc(r.name)}`], ["説明", esc(r.desc)]]) + `<h4 class="aw-h4">許可内容（ステートメント）</h4>` + mini(["効果", "アクション", "リソース"], r.st.map((x) => [x.eff === "Deny" ? badge("Deny（拒否）", "ng") : badge("Allow（許可）"), esc(x.act), esc(x.res === "*" ? "*（すべてのリソース）" : x.res)]), "ステートメントがありません"),
    dos: () => [{ k: "cpol-edit", l: "ポリシーを編集", form: "cpol-edit", pri: true }, { k: "delete", l: "削除", del: true }],
    del: (r) => { if (S.iam.roles.some((x) => x.policies.includes(r.name))) return "ロールにアタッチされているため削除できません。先にロールから外します。"; S.iam.pols = S.iam.pols.filter((x) => x !== r); } },
});
// すでにある画面に、情報を足す（もとの定義は変えずに包む）
{
  const wrap = (k, f) => { const d = PAGES[k].detail; PAGES[k].detail = (r) => d(r) + f(r); };
  wrap("s3:buckets", presignHTML);
  wrap("vpc:subnets", (r) => kv([["S3 への通信の経路", s3PathLabel(r)]]));
  wrap("sqs:queues", (r) => (r.proc ? kv([["（練習用の情報）コンシューマーの処理時間", `約 ${esc(r.proc)} 秒`], ["重複して処理された件数（直近）", sqsDup(r) === 0 ? badge("0 件") : badge(`${sqsDup(r)} 件`, "ng")]]) : ""));
  wrap("ddb:tables", (r) => (r.spiky ? kv([["（練習用の情報）アクセスの特徴", r.mode === "ondemand" ? "キャンペーンの急増にも、自動で追従します" : "キャンペーンのたびに書き込みが急増します（先週は、決めた容量を超えた書き込みが拒否されました）"]]) : ""));
  wrap("ec2:instances", (r) => kv([["インスタンスの状態", r.state === "stopped" ? "停止済み（インスタンスの料金は止まっていますが、EBS ボリュームなどの料金は続きます）" : "実行中"]]));
  PAGES["s3:buckets"].dos = (r) => [...(r.presign ? [{ k: "s3-presign", l: "署名付き URL の設定を編集", form: "s3-presign" }] : []), { k: "s3-lifecycle", l: "ライフサイクルルールを作成", form: "s3-lifecycle", pri: !r.presign }, { k: "s3-bpa", l: "ブロックパブリックアクセスを編集", form: "s3-bpa" }, { k: "s3-ver", l: "バージョニングを編集", form: "s3-ver" }, { k: "s3-enc", l: "デフォルトの暗号化を編集", form: "s3-enc" }, { k: "s3-policy", l: "バケットポリシーを編集", form: "s3-policy" }, { k: "s3-repl", l: "レプリケーションルールを作成", form: "s3-repl" }, { k: "delete", l: "バケットを削除", del: true }];
  PAGES["ddb:tables"].dos = () => [{ k: "ddb-edit", l: "設定を編集", form: "ddb-edit", pri: true }, { k: "delete", l: "削除", del: true }];
  const instDel = PAGES["ec2:instances"].del;
  PAGES["ec2:instances"].dos = (r) => [r.state === "stopped" ? { k: "ec2-start", l: "インスタンスを開始", fn: () => { r.state = "running"; return "インスタンスを開始しました"; } } : { k: "ec2-stop", l: "インスタンスを停止", fn: () => { r.state = "stopped"; return "インスタンスを停止しました"; } }, { k: "ec2-tags", l: "タグを管理", form: "ec2-tags" }, { k: "ec2-role", l: "IAM ロールを変更", form: "ec2-role" }, { k: "delete", l: "インスタンスを終了", del: true }];
  PAGES["ec2:instances"].del = (r) => { const e = instDel(r); S.ec2.vols.forEach((v) => { if (v.inst === r.id) v.inst = ""; }); return e; };
}

const METRICS = { cpu: "平均 CPU 使用率", netin: "平均ネットワーク入力（バイト）", netout: "平均ネットワーク出力（バイト）", alb: "ターゲットあたりの Application Load Balancer リクエスト数" };
const PERIODS = { 60: "1分", 300: "5分", 900: "15分", 3600: "1時間" };
const STATES = { ALARM: "アラーム状態", OK: "OK", INSUFFICIENT_DATA: "データ不足" };
const PROTOS = { email: "Eメール", "email-json": "Eメール-JSON", sms: "SMS", https: "HTTPS", sqs: "Amazon SQS", lambda: "AWS Lambda" };
const BTYPES = { cost: "コスト予算", usage: "使用量予算", sp: "Savings Plans 予算", ri: "リザベーション予算" };
function allocEip() { const e = { id: newId("eipalloc"), ip: `198.51.100.${10 + Math.floor(Math.random() * 230)}`, r: S.region }; S.vpc.eips.push(e); return e; }

/* =====================================================================
   作成・編集フォーム（ウィザード）。項目の型：text/num/area/sel/radio/check/multi/grid/azmap/eip/info/h
   ===================================================================== */
const ruleGrid = (k, l, vpcOfVals) => ({ k, l, t: "grid", add: "ルールを追加", blank: () => ({ type: "HTTPS", port: "443", sk: "any", sv: "" }),
  cols: [
    { k: "type", l: "タイプ", t: () => "sel", opts: () => RULE_TYPES.map(([a]) => [a, a]), onset: (row, v) => { row.port = RULE_TYPES.find((x) => x[0] === v)?.[1] ?? ""; } },
    { k: "port", l: "ポート範囲", t: (row) => (row.type === "カスタム TCP" ? "text" : "ro"), ph: "例：8080" },
    { k: "sk", l: "ソースの種類", t: () => "sel", opts: () => [["any", "Anywhere-IPv4"], ["myip", "マイ IP"], ["cidr", "カスタム（CIDR）"], ["sg", "セキュリティグループ"]], onset: (row) => { row.sv = ""; } },
    { k: "sv", l: "ソース", t: (row) => (row.sk === "cidr" ? "text" : row.sk === "sg" ? "sel" : "ro"), ph: "例：10.0.0.0/16", ro: (row) => ruleCidr({ kind: row.sk }), opts: (row, vals, ctx) => [["", "（選択）"], ...sgOpts(vpcOfVals(vals, ctx))] },
  ],
  v: (rows) => { for (const r of rows) { if (r.type === "カスタム TCP" && !/^\d+(-\d+)?$/.test(String(r.port).trim())) return "カスタム TCP のポート範囲を数字で入れてください（例：8080）。"; if (r.sk === "cidr" && !parseCidr(r.sv)) return "ソースの CIDR が正しくありません（例：10.0.0.0/16）。"; if (r.sk === "sg" && !r.sv) return "ソースのセキュリティグループを選んでください。"; } return ""; } });
const toRule = (r) => ({ type: r.type, port: String(r.port).trim(), src: r.sk === "sg" ? { kind: "sg", v: r.sv } : r.sk === "cidr" ? { kind: "cidr", v: r.sv.trim() } : { kind: r.sk } });
const fromRule = (r) => ({ type: r.type, port: r.port, sk: r.src.kind === "sg" ? "sg" : r.src.kind, sv: r.src.v || "" });

const FORMS = {
  "iam-role": { svc: "iam", page: "iam:roles", title: "ロールを作成", submit: "ロールを作成",
    steps: [
      { t: "信頼されたエンティティを選択", fields: [
        { k: "trust", l: "信頼されたエンティティタイプ", t: "radio", req: true, def: "", opts: () => [["service", "AWS のサービス", "EC2、Lambda などの AWS のサービスが、このアカウントで操作できるようにします。"], ["account", "AWS アカウント", "このアカウントや別のアカウントのエンティティが操作できるようにします。"], ["web", "ウェブアイデンティティ", "外部のウェブ ID プロバイダーでサインインした利用者に許可します。"], ["saml", "SAML 2.0 フェデレーション", "社内のディレクトリでサインインした利用者に許可します。"], ["custom", "カスタム信頼ポリシー", "信頼ポリシーを自分で書きます。"]] },
        { k: "svc", l: "ユースケース（サービスまたはユースケース）", t: "sel", req: true, def: "", show: (v) => v.trust === "service", opts: () => [["", "（選択）"], ["EC2", "EC2"], ["Lambda", "Lambda"], ["Elastic Container Service", "Elastic Container Service"], ["CloudFormation", "CloudFormation"]] },
      ] },
      { t: "許可を追加", fields: [{ k: "pol", l: "許可ポリシー", t: "multi", search: true, def: [], d: "付けるポリシーにチェックします。", opts: () => policyOpts() }] },
      { t: "名前、確認、および作成", fields: [
        { k: "name", l: "ロール名", t: "text", req: true, def: "", ph: "例：ec2-s3-readonly", d: "英数字と「+=,.@-_」が使えます。", v: (x) => (!/^[\w+=,.@-]+$/.test(x) ? "ロール名に使えない文字が入っています。" : S.iam.roles.some((r) => r.name.toLowerCase() === x.toLowerCase()) ? "同じ名前のロールがすでにあります。" : "") },
        { k: "desc", l: "説明", t: "area", def: "", ph: "このロールの用途" },
        { k: "sum", t: "info", html: (v) => `<b>ステップ1：信頼されたエンティティ</b><br>${esc(v.trust === "service" ? `AWS のサービス：${v.svc}` : v.trust)}<br><b>ステップ2：許可ポリシー</b><br>${esc(v.pol.join(", ") || "なし")}` },
      ] },
    ],
    done: (v) => { S.iam.roles.push({ name: v.name.trim(), trust: v.trust === "service" ? { kind: "service", svc: v.svc } : { kind: v.trust, label: { account: "AWS アカウント", web: "ウェブアイデンティティ", saml: "SAML 2.0 フェデレーション", custom: "カスタム信頼ポリシー" }[v.trust] }, policies: v.pol, desc: v.desc }); return `ロール ${v.name} を作成しました`; } },

  "vpc-create": { svc: "vpc", page: "vpc:vpcs", title: "VPC を作成", submit: "VPC を作成",
    steps: [{ t: "VPC の設定", fields: [
      { k: "res", l: "作成するリソース", t: "radio", def: "vpc", opts: () => [["vpc", "VPC のみ", "VPC だけを作り、サブネットなどは自分で足します。"], ["more", "VPC など", "この練習では使いません。", true]] },
      { k: "name", l: "名前タグ - オプション", t: "text", def: "", ph: "例：app-vpc" },
      { k: "cidr", l: "IPv4 CIDR", t: "text", req: true, def: "", ph: "例：10.0.0.0/16", d: "VPC 全体の IP アドレスの範囲です。", v: (x) => { const c = parseCidr(x); return !c ? "CIDR の形が正しくありません（例：10.0.0.0/16）。" : !c.aligned ? "ネットワークアドレスが区切りに合っていません（例：10.0.0.0/16）。" : c.n < 16 || c.n > 28 ? "ネットマスクが VPC で使える範囲の外です。" : ""; } },
      { k: "ten", l: "テナンシー", t: "sel", def: "default", opts: () => [["default", "デフォルト"], ["dedicated", "専用"]] },
    ] }],
    done: (v) => { addVpc(S, { name: v.name.trim(), cidr: v.cidr.trim(), r: S.region }); return "VPC を作成しました"; } },

  "subnet-create": { svc: "vpc", page: "vpc:subnets", title: "サブネットを作成", submit: "サブネットを作成",
    steps: [{ t: "サブネットの設定", fields: [
      { k: "vpc", l: "VPC ID", t: "sel", req: true, def: "", d: "このサブネットを作る VPC を選びます。", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
      { k: "name", l: "サブネット名", t: "text", def: "", ph: "例：public-a" },
      { k: "az", l: "アベイラビリティーゾーン", t: "sel", req: true, def: "", opts: () => [["", "（選択）"], ...AZS[S.region].map((a) => [a, a])] },
      { k: "cidr", l: "IPv4 サブネット CIDR ブロック", t: "text", req: true, def: "", ph: "例：10.0.1.0/24", v: (x, v) => { const c = parseCidr(x), vp = vpcOf(v.vpc); if (!c) return "CIDR の形が正しくありません（例：10.0.1.0/24）。"; if (!c.aligned) return "ネットワークアドレスが区切りに合っていません。"; if (vp && !cidrContains(vp.cidr, x)) return `VPC の範囲（${vp.cidr}）の中で指定してください。`; const o = S.vpc.subnets.find((s) => s.vpc === v.vpc && cidrOverlap(s.cidr, x)); return o ? `ほかのサブネット（${o.name || o.id}：${o.cidr}）と範囲が重なっています。` : ""; } },
    ] }],
    done: (v) => { S.vpc.subnets.push({ id: newId("subnet"), name: v.name.trim(), vpc: v.vpc, az: v.az, cidr: v.cidr.trim(), r: S.region }); return "サブネットを作成しました"; } },

  "igw-create": { svc: "vpc", page: "vpc:igws", title: "インターネットゲートウェイの作成", submit: "インターネットゲートウェイの作成",
    steps: [{ t: "インターネットゲートウェイの設定", fields: [{ k: "name", l: "名前タグ", t: "text", def: "", ph: "例：app-igw" }, { k: "i", t: "info", html: () => "作った直後は「Detached」です。作成後に VPC にアタッチします。" }] }],
    done: (v) => { S.vpc.igws.push({ id: newId("igw"), name: v.name.trim(), vpc: null, r: S.region }); return "インターネットゲートウェイを作成しました。次は「VPC にアタッチ」します"; } },
  "igw-attach": { svc: "vpc", page: "vpc:igws", title: "VPC にアタッチ", submit: "インターネットゲートウェイのアタッチ",
    steps: [{ t: "VPC", fields: [{ k: "vpc", l: "使用可能な VPC", t: "sel", req: true, def: "", d: "1つの VPC にアタッチできるインターネットゲートウェイは1つです。", opts: () => [["", "（VPC を選択）"], ...reg(S.vpc.vpcs).filter((x) => !S.vpc.igws.some((g) => g.vpc === x.id)).map((x) => [x.id, nm(x)])] }] }],
    done: (v, ctx) => { ctx.vpc = v.vpc; return "VPC にアタッチしました"; } },

  "rtb-create": { svc: "vpc", page: "vpc:rtbs", title: "ルートテーブルを作成", submit: "ルートテーブルを作成",
    steps: [{ t: "ルートテーブルの設定", fields: [{ k: "name", l: "名前 - オプション", t: "text", def: "", ph: "例：public-rt" }, { k: "vpc", l: "VPC", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] }] }],
    done: (v) => { const vp = vpcOf(v.vpc); S.vpc.rtbs.push({ id: newId("rtb"), name: v.name.trim(), vpc: v.vpc, main: false, routes: [{ dest: vp.cidr, target: "local" }], assoc: [], r: S.region }); return "ルートテーブルを作成しました"; } },
  "rtb-routes": { svc: "vpc", page: "vpc:rtbs", title: "ルートを編集", submit: "変更を保存",
    init: (ctx) => ({ routes: ctx.routes.map((r) => ({ ...r })) }),
    steps: [{ t: "ルート", fields: [{ k: "routes", l: "ルート", t: "grid", add: "ルートを追加", blank: () => ({ dest: "", target: "" }), fixed: (row) => row.target === "local" || row.target.startsWith("vpce-"),
      cols: [
        { k: "dest", l: "送信先", t: (row) => (row.target === "local" || row.target.startsWith("vpce-") ? "ro" : "text"), ph: "例：0.0.0.0/0", ro: (row) => row.dest },
        { k: "target", l: "ターゲット", t: (row) => (row.target === "local" || row.target.startsWith("vpce-") ? "ro" : "sel"), ro: (row) => row.target, opts: (row, v, ctx) => [["", "（ターゲットを選択）"], ...S.vpc.igws.filter((g) => g.vpc === ctx.vpc).map((g) => [g.id, `インターネットゲートウェイ ${g.id}${g.name ? `（${g.name}）` : ""}`]), ...S.vpc.nats.filter((n) => n.vpc === ctx.vpc).map((n) => [n.id, `NAT ゲートウェイ ${n.id}${n.name ? `（${n.name}）` : ""}`]), ...S.vpc.peerings.filter((p) => p.req === ctx.vpc || p.acc === ctx.vpc).map((p) => [p.id, `ピアリング接続 ${p.id}${p.name ? `（${p.name}）` : ""}`]), ...(S.vpc.tgws || []).filter((g) => g.r === S.region).map((g) => [g.id, `Transit Gateway ${g.id}${g.name ? `（${g.name}）` : ""}`]), ...(row.target && !S.vpc.igws.some((g) => g.id === row.target) && !S.vpc.nats.some((n) => n.id === row.target) && !S.vpc.peerings.some((p) => p.id === row.target) && !(S.vpc.tgws || []).some((g) => g.id === row.target) ? [[row.target, `${row.target}（削除済み・ブラックホール）`]] : [])] },
      ],
      v: (rows) => { const seen = new Set(); for (const r of rows) { if (r.target.startsWith("vpce-")) continue; if (!parseCidr(r.dest)) return `送信先「${r.dest || "（空）"}」の CIDR が正しくありません（例：0.0.0.0/0）。`; if (seen.has(r.dest.trim())) return `送信先 ${r.dest} が重複しています。`; seen.add(r.dest.trim()); if (!r.target) return "ターゲットを選んでください。"; } return ""; } }] }],
    done: (v, ctx) => { ctx.routes = v.routes.map((r) => ({ dest: r.dest.trim(), target: r.target })); return "ルートを保存しました"; } },
  "rtb-assoc": { svc: "vpc", page: "vpc:rtbs", title: "サブネットの関連付けを編集", submit: "関連付けを保存",
    init: (ctx) => ({ assoc: [...ctx.assoc] }),
    steps: [{ t: "使用可能なサブネット", fields: [{ k: "assoc", l: "関連付けるサブネット", t: "multi", def: [], d: "1つのサブネットに関連付けられるルートテーブルは1つです。ほかのルートテーブルに関連付いていたサブネットは、こちらに付け替わります。", opts: (v, ctx) => S.vpc.subnets.filter((s) => s.vpc === ctx.vpc).map((s) => { const cur = effRtb(S, s); return [s.id, `${nm(s)} ・ ${s.cidr}`, `現在のルートテーブル：${cur?.id || "-"}${cur?.main ? "（メイン）" : ""}`]; }) }] }],
    done: (v, ctx) => { S.vpc.rtbs.forEach((t) => { if (t !== ctx) t.assoc = t.assoc.filter((a) => !v.assoc.includes(a)); }); ctx.assoc = [...v.assoc]; return "サブネットの関連付けを保存しました"; } },

  "nat-create": { svc: "vpc", page: "vpc:nats", title: "NAT ゲートウェイを作成", submit: "NAT ゲートウェイを作成",
    steps: [{ t: "NAT ゲートウェイの設定", fields: [
      { k: "name", l: "名前 - オプション", t: "text", def: "", ph: "例：app-nat" },
      { k: "subnet", l: "サブネット", t: "sel", req: true, def: "", d: "NAT ゲートウェイを作るサブネットを選びます。", opts: () => [["", "（サブネットを選択）"], ...subOpts()] },
      { k: "type", l: "接続タイプ", t: "radio", def: "public", opts: () => [["public", "パブリック", "インターネットへの出口になります。Elastic IP が必要です。"], ["private", "プライベート", "ほかの VPC やオンプレミスへの出口。インターネットには出られません。"]] },
      { k: "eip", l: "Elastic IP 割り当て ID", t: "eip", req: true, def: "", show: (v) => v.type === "public" },
    ] }],
    done: (v) => { const s = subOf(v.subnet); S.vpc.nats.push({ id: newId("nat"), name: v.name.trim(), subnet: s.id, vpc: s.vpc, type: v.type, eip: v.type === "public" ? v.eip : "", r: S.region }); return "NAT ゲートウェイを作成しました"; } },

  "sg-create": { svc: "vpc", page: "vpc:sgs", title: "セキュリティグループを作成", submit: "セキュリティグループを作成",
    steps: [{ t: "基本的な詳細", fields: [
      { k: "name", l: "セキュリティグループ名", t: "text", req: true, def: "", ph: "例：web-sg", v: (x, v) => (/^sg-/i.test(x) ? "名前を sg- で始めることはできません。" : S.vpc.sgs.some((g) => g.vpc === v.vpc && g.name.toLowerCase() === x.toLowerCase()) ? "この VPC に同じ名前のセキュリティグループがあります。" : "") },
      { k: "desc", l: "説明", t: "text", req: true, def: "", ph: "例：web servers" },
      { k: "vpc", l: "VPC", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
      { k: "h1", t: "h", l: "インバウンドルール" },
      ruleGrid("inb", "インバウンドルール", (v) => v.vpc),
      { k: "h2", t: "h", l: "アウトバウンドルール" },
      { k: "outb", t: "info", html: () => "すべてのトラフィック ・ すべて ・ 0.0.0.0/0（既定のまま）" },
    ] }],
    init: () => ({ inb: [] }),
    done: (v) => { S.vpc.sgs.push({ id: newId("sg"), name: v.name.trim(), desc: v.desc, vpc: v.vpc, inb: v.inb.map(toRule), outb: [{ type: "すべてのトラフィック", port: "すべて", src: { kind: "any" } }], r: S.region }); return "セキュリティグループを作成しました"; } },
  "sg-inbound": { svc: "vpc", page: "vpc:sgs", title: "インバウンドルールを編集", submit: "ルールを保存",
    init: (ctx) => ({ inb: ctx.inb.map(fromRule) }),
    steps: [{ t: "インバウンドルール", fields: [ruleGrid("inb", "インバウンドルール", (v, ctx) => ctx.vpc)] }],
    done: (v, ctx) => { ctx.inb = v.inb.map(toRule); return "インバウンドルールを保存しました"; } },

  "s3-create": { svc: "s3", page: "s3:buckets", title: "バケットを作成", submit: "バケットを作成",
    steps: [{ t: "一般的な設定", fields: [
      { k: "region", l: "AWS リージョン", t: "sel", def: () => S.region, opts: () => REGIONS.map(([a, b]) => [a, `${b} ${a}`]) },
      { k: "name", l: "バケット名", t: "text", req: true, def: "", ph: "例：app-logs-2026-xyz", d: "バケット名は世界中ですべてのアカウントを通して一意にします。小文字の英字・数字・ハイフン・ピリオドが使えます。", v: (x) => (!/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(x) || x.includes("..") ? "使えるのは小文字の英字・数字・ハイフン・ピリオドで、最初と最後は英数字です。" : x.length < 3 || x.length > 63 ? "バケット名が短すぎるか長すぎます。" : TAKEN_BUCKETS.includes(x) || S.s3.buckets.some((b) => b.name === x) ? "このバケット名はすでに使われています（バケット名は世界で一意）。" : "") },
      { k: "own", l: "オブジェクト所有者", t: "radio", def: "off", opts: () => [["off", "ACL 無効（推奨）", "バケットの所有者がすべてのオブジェクトを所有し、アクセスはポリシーで管理します。"], ["on", "ACL 有効", "ほかのアカウントのオブジェクトを ACL で管理します。"]] },
      { k: "h1", t: "h", l: "このバケットのブロックパブリックアクセス設定" },
      { k: "bpa", t: "check", def: true, cl: "パブリックアクセスをすべてブロック", d: "オンにすると、バケットポリシーや ACL の書き方にかかわらず、インターネットへの公開を防ぎます。" },
      { k: "bpaw", t: "info", warn: true, show: (v) => !v.bpa, html: () => "ブロックパブリックアクセスをすべてオフにすると、このバケットとオブジェクトが公開される可能性があります。" },
      { k: "h2", t: "h", l: "バケットのバージョニング" },
      { k: "ver", l: "バケットのバージョニング", t: "radio", def: "off", opts: () => [["off", "無効にする"], ["on", "有効にする", "上書き・削除しても、前のバージョンに戻せます。"]] },
      { k: "h3", t: "h", l: "デフォルトの暗号化" },
      { k: "enc", l: "暗号化タイプ", t: "radio", def: "SSE-S3", opts: () => [["SSE-S3", "Amazon S3 マネージドキーを使用したサーバー側の暗号化（SSE-S3）"], ["SSE-KMS", "AWS Key Management Service キーを使用したサーバー側の暗号化（SSE-KMS）"], ["DSSE-KMS", "AWS KMS キーによる二層式サーバー側の暗号化（DSSE-KMS）"]] },
      { k: "kms", l: "AWS KMS キー", t: "sel", def: "aws/s3", show: (v) => v.enc !== "SSE-S3", opts: () => [["aws/s3", "AWS マネージドキー（aws/s3）"], ...S.kms.keys.map((k) => [k.id, `カスタマーマネージドキー（${k.alias}）`])] },
      { k: "bkey", l: "バケットキー", t: "radio", def: "on", show: (v) => v.enc === "SSE-KMS", opts: () => [["off", "無効にする"], ["on", "有効にする", "KMS へのリクエストを減らします。"]] },
    ] }],
    done: (v) => { S.s3.buckets.push({ name: v.name.trim(), r: v.region, bpa: !!v.bpa, ver: v.ver === "on", enc: v.enc, kms: v.kms, rules: [], policy: [], repl: null }); return `バケット ${v.name} を作成しました`; } },
  "s3-bpa": { svc: "s3", page: "s3:buckets", title: "ブロックパブリックアクセス（バケット設定）を編集", submit: "変更の保存", init: (b) => ({ bpa: b.bpa }),
    steps: [{ t: "ブロックパブリックアクセス", fields: [{ k: "bpa", t: "check", def: true, cl: "パブリックアクセスをすべてブロック" }, { k: "bpaw", t: "info", warn: true, show: (v) => !v.bpa, html: () => "オフにすると、このバケットとオブジェクトが公開される可能性があります。" }] }],
    done: (v, b) => { b.bpa = !!v.bpa; return "保存しました"; } },
  "s3-ver": { svc: "s3", page: "s3:buckets", title: "バケットのバージョニングを編集", submit: "変更の保存", init: (b) => ({ ver: b.ver ? "on" : "off" }),
    steps: [{ t: "バケットのバージョニング", fields: [{ k: "ver", l: "バケットのバージョニング", t: "radio", def: "off", opts: () => [["off", "停止する"], ["on", "有効にする"]] }] }],
    done: (v, b) => { b.ver = v.ver === "on"; return "保存しました"; } },
  "s3-enc": { svc: "s3", page: "s3:buckets", title: "デフォルトの暗号化を編集", submit: "変更の保存", init: (b) => ({ enc: b.enc, kms: b.kms || "aws/s3" }),
    steps: [{ t: "デフォルトの暗号化", fields: [{ k: "enc", l: "暗号化タイプ", t: "radio", def: "SSE-S3", opts: () => [["SSE-S3", "Amazon S3 マネージドキーを使用したサーバー側の暗号化（SSE-S3）"], ["SSE-KMS", "AWS Key Management Service キーを使用したサーバー側の暗号化（SSE-KMS）"], ["DSSE-KMS", "AWS KMS キーによる二層式サーバー側の暗号化（DSSE-KMS）"]] }, { k: "kms", l: "AWS KMS キー", t: "sel", def: "aws/s3", show: (v) => v.enc !== "SSE-S3", opts: () => [["aws/s3", "AWS マネージドキー（aws/s3）"], ...S.kms.keys.map((k) => [k.id, `カスタマーマネージドキー（${k.alias}）`])] }] }],
    done: (v, b) => { b.enc = v.enc; b.kms = v.kms; return "保存しました"; } },
  "s3-lifecycle": { svc: "s3", page: "s3:buckets", title: "ライフサイクルルールを作成", submit: "ルールの作成",
    init: () => ({ trans: [] }),
    steps: [{ t: "ライフサイクルルールの設定", fields: [
      { k: "name", l: "ライフサイクルルール名", t: "text", req: true, def: "", ph: "例：logs-archive" },
      { k: "scope", l: "ルールスコープを選択", t: "radio", def: "prefix", opts: () => [["prefix", "1つ以上のフィルターを使用してこのルールのスコープを制限する"], ["all", "バケット内のすべてのオブジェクトに適用"]] },
      { k: "prefix", l: "プレフィックス", t: "text", req: true, def: "", ph: "例：logs/", show: (v) => v.scope === "prefix" },
      { k: "h1", t: "h", l: "ライフサイクルルールのアクション：オブジェクトの現行バージョンをストレージクラス間で移動" },
      { k: "trans", l: "ストレージクラスの移行", t: "grid", add: "移行を追加", blank: () => ({ cls: "", days: "" }), req: true,
        cols: [{ k: "cls", l: "ストレージクラスの移行を選択", t: () => "sel", opts: () => [["", "（選択）"], ...S3_CLASSES] }, { k: "days", l: "オブジェクト作成後の日数", t: () => "text", ph: "例：30" }],
        v: (rows) => { const seen = new Set(); for (const r of rows) { if (!r.cls) return "ストレージクラスを選んでください。"; if (!isInt(r.days) || +r.days < 1) return "日数は1以上の整数で入れてください。"; if (seen.has(r.cls)) return "同じストレージクラスへの移行が2つあります。"; seen.add(r.cls); } return ""; } },
    ] }],
    done: (v, b) => { b.rules.push({ name: v.name.trim(), scope: v.scope, prefix: v.prefix, trans: v.trans.map((t) => ({ cls: t.cls, days: String(t.days).trim() })) }); return "ライフサイクルルールを作成しました"; } },

  "lt-create": { svc: "ec2", page: "ec2:lts", title: "起動テンプレートを作成", submit: "起動テンプレートを作成",
    steps: [{ t: "起動テンプレートの内容", fields: [
      { k: "name", l: "起動テンプレート名", t: "text", req: true, def: "", ph: "例：web-template", v: (x, v, ctx) => (S.ec2.lts.some((l) => l !== ctx && l.name === x.trim()) ? "同じ名前の起動テンプレートがあります。" : "") },
      { k: "ami", l: "アプリケーションおよび OS イメージ（Amazon マシンイメージ）", t: "radio", def: "Amazon Linux 2023 AMI", opts: () => [["Amazon Linux 2023 AMI", "Amazon Linux 2023 AMI"], ["Ubuntu Server 24.04 LTS", "Ubuntu Server 24.04 LTS"], ["Windows Server 2022 Base", "Microsoft Windows Server 2022 Base"]] },
      { k: "type", l: "インスタンスタイプ", t: "sel", def: "t3.micro", opts: () => ["t3.micro", "t3.small", "m7i.large", "c7i.large", "r7i.large"].map((x) => [x, x]) },
      { k: "key", l: "キーペア（ログイン）", t: "sel", def: "", opts: () => [["", "起動テンプレートに含めない"], ["practice-key", "practice-key"]] },
      { k: "subnet", l: "サブネット", t: "sel", def: "", opts: () => [["", "起動テンプレートに含めない"], ...subOpts()] },
      { k: "sg", l: "セキュリティグループ", t: "sel", def: "", opts: () => [["", "（選択しない）"], ...sgOpts()] },
      { k: "h1", t: "h", l: "高度な詳細" },
      { k: "profile", l: "IAM インスタンスプロフィール", t: "sel", def: "", d: "EC2 を信頼しているロール（インスタンスプロファイル）だけが一覧に出ます。", opts: () => [["", "起動テンプレートに含めない"], ...ec2Roles().map((r) => [r.name, `${r.name}（arn:aws:iam::${ACCOUNT}:instance-profile/${r.name}）`])] },
      { k: "ud", l: "ユーザーデータ - オプション", t: "area", def: "", rows: 7, mono: true, d: "インスタンスの起動時に実行するスクリプトです。" },
    ] }],
    done: (v) => { S.ec2.lts.push({ id: newId("lt"), name: v.name.trim(), ver: 1, ami: v.ami, type: v.type, key: v.key, sg: v.sg, subnet: v.subnet, profile: v.profile, ud: v.ud, r: S.region }); return "起動テンプレートを作成しました"; } },
  "ec2-launch": { svc: "ec2", page: "ec2:lts", title: "テンプレートからインスタンスを起動", submit: "インスタンスを起動",
    init: (lt) => ({ subnet: lt.subnet || "", name: "" }),
    steps: [{ t: "起動テンプレートのバージョンと上書き", fields: [
      { k: "info", t: "info", html: (v, lt) => `起動テンプレート：<b>${esc(lt.name)}</b>（バージョン ${esc(lt.ver)}）<br>IAM インスタンスプロフィール：${esc(lt.profile || "なし")}` },
      { k: "name", l: "名前（Name タグ）", t: "text", def: "", ph: "例：web-1" },
      { k: "subnet", l: "サブネット", t: "sel", req: true, def: "", opts: () => [["", "（サブネットを選択）"], ...subOpts()] },
    ] }],
    done: (v, lt) => { S.ec2.instances.push({ id: "i-0" + Math.random().toString(16).slice(2, 12), name: v.name.trim(), lt: lt.id, ami: lt.ami, type: lt.type, profile: lt.profile, ud: lt.ud, subnet: v.subnet, sg: lt.sg || "", pub: "", tags: {}, r: S.region }); return "インスタンスを起動しました"; } },
  "ec2-role": { svc: "ec2", page: "ec2:instances", title: "IAM ロールを変更", submit: "IAM ロールの更新",
    init: (i) => ({ profile: i.profile || "" }),
    steps: [{ t: "IAM ロール", fields: [{ k: "profile", l: "IAM ロール", t: "sel", def: "", opts: () => [["", "IAM ロールがありません"], ...ec2Roles().map((r) => [r.name, r.name])] }] }],
    done: (v, i) => { i.profile = v.profile; return "IAM ロールを更新しました"; } },

  "tg-create": { svc: "ec2", page: "ec2:tgs", title: "ターゲットグループの作成", submit: "ターゲットグループの作成",
    steps: [
      { t: "グループの詳細の指定", fields: [
        { k: "ttype", l: "ターゲットタイプの選択", t: "radio", req: true, def: "", opts: () => [["instance", "インスタンス", "Auto Scaling グループのインスタンスを登録するときに使います。"], ["ip", "IP アドレス"], ["lambda", "Lambda 関数"], ["alb", "Application Load Balancer"]] },
        { k: "name", l: "ターゲットグループ名", t: "text", req: true, def: "", ph: "例：web-tg", v: (x) => (S.ec2.tgs.some((t) => t.name === x.trim()) ? "同じ名前のターゲットグループがあります。" : "") },
        { k: "proto", l: "プロトコル", t: "sel", def: "HTTP", show: (v) => v.ttype !== "lambda", opts: () => [["HTTP", "HTTP"], ["HTTPS", "HTTPS"], ["TCP", "TCP"]] },
        { k: "port", l: "ポート", t: "num", req: true, def: "80", show: (v) => v.ttype !== "lambda", v: (x) => (!isInt(x) ? "ポートは数字で入れてください。" : "") },
        { k: "vpc", l: "VPC", t: "sel", req: true, def: "", show: (v) => v.ttype !== "lambda", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
        { k: "hc", l: "ヘルスチェックパス", t: "text", def: "/", show: (v) => v.ttype !== "lambda" },
      ] },
      { t: "ターゲットを登録", fields: [{ k: "i", t: "info", html: () => "Auto Scaling グループにアタッチすると、起動したインスタンスが自動でここに登録されます。今は登録しなくてかまいません。" }] },
    ],
    done: (v) => { S.ec2.tgs.push({ name: v.name.trim(), ttype: v.ttype, proto: v.proto, port: String(v.port).trim(), vpc: v.vpc, hc: v.hc, r: S.region }); return "ターゲットグループを作成しました"; } },
  "lb-create": { svc: "ec2", page: "ec2:lbs", title: "ロードバランサーの作成", submit: "ロードバランサーの作成",
    steps: [
      { t: "ロードバランサータイプ", fields: [{ k: "type", l: "ロードバランサーのタイプ", t: "radio", req: true, def: "", opts: () => [["application", "Application Load Balancer", "HTTP・HTTPS（レイヤー7）。パスやホスト名で振り分けます。"], ["network", "Network Load Balancer", "TCP・UDP・TLS（レイヤー4）。固定 IP、超低遅延が要るとき。"], ["gateway", "Gateway Load Balancer", "ファイアウォールなどの仮想アプライアンスを通すとき。"]] }] },
      { t: "基本的な設定とネットワーク", fields: [
        { k: "name", l: "ロードバランサー名", t: "text", req: true, def: "", ph: "例：web-alb", v: (x) => (S.ec2.lbs.some((l) => l.name === x.trim()) ? "同じ名前のロードバランサーがあります。" : "") },
        { k: "scheme", l: "スキーム", t: "radio", def: "internet-facing", show: (v) => v.type !== "gateway", opts: () => [["internet-facing", "インターネット向け", "インターネットからの通信を受けます。パブリックサブネットに置きます。"], ["internal", "内部", "VPC の中からの通信だけを受けます。"]] },
        { k: "vpc", l: "VPC", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
        { k: "map", l: "マッピング（アベイラビリティーゾーンとサブネット）", t: "azmap", def: {}, d: "ロードバランサーがトラフィックを受けるAZと、各AZのサブネットを選びます。", v: (m, v) => { const n = Object.values(m).filter(Boolean).length; return v.type === "application" && n < 2 ? "Application Load Balancer では、少なくとも2つのアベイラビリティーゾーンを選ぶ必要があります。" : n < 1 ? "アベイラビリティーゾーンを選んでください。" : ""; } },
        { k: "sg", l: "セキュリティグループ", t: "sel", req: true, def: "", show: (v) => v.type === "application", opts: (v) => [["", "（選択）"], ...sgOpts(v.vpc)] },
        { k: "h1", t: "h", l: "リスナーとルーティング" },
        { k: "lis", l: "リスナー", t: "grid", add: "リスナーを追加", req: true, blank: () => ({ proto: "HTTP", port: "80", tg: "" }),
          cols: [{ k: "proto", l: "プロトコル", t: () => "sel", opts: (r, v) => (v.type === "application" ? [["HTTP", "HTTP"], ["HTTPS", "HTTPS"]] : [["TCP", "TCP"], ["UDP", "UDP"], ["TLS", "TLS"]]) }, { k: "port", l: "ポート", t: () => "text" }, { k: "tg", l: "デフォルトアクション（転送先）", t: () => "sel", opts: (r, v) => [["", "（ターゲットグループを選択）"], ...tgOpts(v.vpc)] }],
          v: (rows) => { for (const r of rows) { if (!isInt(r.port)) return "リスナーのポートを数字で入れてください。"; if (!r.tg) return "転送先のターゲットグループを選んでください（同じ VPC のものだけ選べます）。"; } return ""; } },
      ] },
    ],
    init: () => ({ lis: [{ proto: "HTTP", port: "80", tg: "" }] }),
    done: (v) => { const map = Object.fromEntries(Object.entries(v.map).filter(([, s]) => s)); S.ec2.lbs.push({ name: v.name.trim(), type: v.type, scheme: v.scheme, vpc: v.vpc, map, sg: v.sg, listeners: v.lis.map((l) => ({ ...l, port: String(l.port).trim() })), r: S.region }); return "ロードバランサーを作成しました"; } },
  "asg-create": { svc: "ec2", page: "ec2:asgs", title: "Auto Scaling グループを作成", submit: "Auto Scaling グループを作成",
    steps: [
      { t: "起動テンプレートを選択", fields: [
        { k: "name", l: "Auto Scaling グループ名", t: "text", req: true, def: "", ph: "例：web-asg", v: (x) => (S.ec2.asgs.some((a) => a.name === x.trim()) ? "同じ名前のグループがあります。" : "") },
        { k: "lt", l: "起動テンプレート", t: "sel", req: true, def: "", opts: () => [["", "（起動テンプレートを選択）"], ...reg(S.ec2.lts).map((l) => [l.id, `${l.name}（${l.id}）`])] },
      ] },
      { t: "インスタンス起動オプションを選択", fields: [
        { k: "vpc", l: "VPC", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
        { k: "subnets", l: "アベイラビリティーゾーンとサブネット", t: "multi", req: true, def: [], d: "インスタンスを起動するサブネットを選びます。", opts: (v) => S.vpc.subnets.filter((s) => s.vpc === v.vpc).map((s) => [s.id, `${s.az} | ${nm(s)}`, s.cidr]) },
      ] },
      { t: "他のサービスと統合", fields: [
        { k: "lbm", l: "ロードバランシング", t: "radio", def: "none", opts: () => [["none", "ロードバランサーがありません"], ["attach", "既存のロードバランサーにアタッチ"]] },
        { k: "tg", l: "既存のロードバランサーターゲットグループ", t: "sel", req: true, def: "", show: (v) => v.lbm === "attach", opts: (v) => [["", "（ターゲットグループを選択）"], ...tgOpts(v.vpc)] },
        { k: "elbhc", t: "check", def: false, cl: "Elastic Load Balancing のヘルスチェックをオンにする", d: "オンにすると、ロードバランサーのヘルスチェックで異常と判定されたインスタンスも入れ替えます。", show: (v) => v.lbm === "attach" },
      ] },
      { t: "グループサイズとスケーリングを設定", fields: [
        { k: "des", l: "希望する容量", t: "num", req: true, def: "1", v: (x) => (!isInt(x) ? "数字で入れてください。" : "") },
        { k: "min", l: "希望する最小容量", t: "num", req: true, def: "1", v: (x, v) => (!isInt(x) ? "数字で入れてください。" : +x > +v.des ? "最小容量は希望する容量以下にします。" : "") },
        { k: "max", l: "希望する最大容量", t: "num", req: true, def: "1", v: (x, v) => (!isInt(x) ? "数字で入れてください。" : +x < +v.des ? "最大容量は希望する容量以上にします。" : "") },
        { k: "pol", l: "自動スケーリング", t: "radio", def: "none", opts: () => [["none", "スケーリングポリシーなし"], ["target", "ターゲット追跡スケーリングポリシー", "選んだメトリクスが目標値に近づくように、台数を自動で増減します。"]] },
        { k: "metric", l: "メトリクスタイプ", t: "sel", def: "cpu", show: (v) => v.pol === "target", opts: () => Object.entries(METRICS) },
        { k: "target", l: "ターゲット値", t: "num", req: true, def: "", show: (v) => v.pol === "target", v: (x) => (isNaN(+x) || +x <= 0 ? "ターゲット値を数字で入れてください。" : "") },
      ] },
      { t: "確認", fields: [{ k: "sum", t: "info", html: (v) => `起動テンプレート：${esc(S.ec2.lts.find((l) => l.id === v.lt)?.name)}<br>サブネット：${esc(v.subnets.map((s) => subOf(s)?.name || s).join(", "))}<br>ロードバランサー：${esc(v.lbm === "attach" ? v.tg : "なし")}（ELB ヘルスチェック：${v.elbhc && v.lbm === "attach" ? "オン" : "オフ"}）<br>容量：希望 ${esc(v.des)} ・ 最小 ${esc(v.min)} ・ 最大 ${esc(v.max)}<br>スケーリング：${v.pol === "target" ? `ターゲット追跡（${esc(METRICS[v.metric])} = ${esc(v.target)}）` : "なし"}` }] },
    ],
    done: (v) => { S.ec2.asgs.push({ name: v.name.trim(), lt: v.lt, vpc: v.vpc, subnets: v.subnets, tg: v.lbm === "attach" ? v.tg : "", elbhc: v.lbm === "attach" && !!v.elbhc, des: v.des, min: v.min, max: v.max, policy: v.pol === "target" ? { kind: "target", metric: v.metric, target: String(v.target).trim() } : null, r: S.region }); return "Auto Scaling グループを作成しました"; } },

  "rds-create": { svc: "rds", page: "rds:dbs", title: "データベースの作成", submit: "データベースの作成",
    steps: [{ t: "データベースの作成", fields: [
      { k: "how", l: "データベース作成方法を選択", t: "radio", def: "std", opts: () => [["std", "標準作成", "可用性・セキュリティ・バックアップなどをすべて自分で設定します。"], ["easy", "簡単に作成", "この練習では使いません。", true]] },
      { k: "engine", l: "エンジンのタイプ", t: "radio", req: true, def: "", opts: () => ["MySQL", "PostgreSQL", "MariaDB", "Oracle", "Microsoft SQL Server"].map((x) => [x, x]) },
      { k: "tmpl", l: "テンプレート", t: "radio", def: "dev", opts: () => [["prod", "本番稼働用", "高い可用性と安定した性能の既定値。"], ["dev", "開発/テスト"], ["free", "無料利用枠"]] },
      { k: "depl", l: "可用性と耐久性（デプロイオプション）", t: "radio", req: true, def: "", opts: () => [["multi-cluster", "マルチ AZ DB クラスター", "1つの書き込み用と、読み取りもできる2つのスタンバイを別々のAZに作ります。"], ["multi-inst", "マルチ AZ DB インスタンス", "別のAZにスタンバイを作り、障害時に自動で切り替えます。スタンバイは読み取りに使えません。"], ["single", "単一の DB インスタンス", "スタンバイを作りません。"]],
        v: (x, v) => (v.tmpl === "free" && x !== "single" ? "無料利用枠のテンプレートでは、単一の DB インスタンスだけを選べます。" : x === "multi-cluster" && !["MySQL", "PostgreSQL"].includes(v.engine) ? "マルチ AZ DB クラスターは、このエンジンでは選べません。" : "") },
      { k: "h1", t: "h", l: "設定" },
      { k: "id", l: "DB インスタンス識別子", t: "text", req: true, def: "", ph: "例：app-db", v: (x) => (!/^[a-z][a-z0-9-]*$/.test(x.trim()) ? "小文字の英字で始め、小文字・数字・ハイフンで入れてください。" : S.rds.dbs.some((d) => d.id === x.trim()) ? "同じ識別子の DB があります。" : "") },
      { k: "cred", l: "認証情報管理", t: "radio", def: "sm", opts: () => [["sm", "AWS Secrets Manager で管理 - 最も安全", "マスターパスワードを Secrets Manager が作って保管し、ローテーションもできます。"], ["self", "セルフマネージド", "パスワードを自分で決めます。"]], v: (x) => (x === "self" ? "この練習ではパスワードの欄を使いません。「AWS Secrets Manager で管理」を選びます。" : "") },
      { k: "cls", l: "DB インスタンスクラス", t: "sel", def: "db.m7g.large", opts: () => ["db.t4g.micro", "db.m7g.large", "db.r7g.large"].map((x) => [x, x]) },
      { k: "h2", t: "h", l: "接続" },
      { k: "vpc", l: "Virtual Private Cloud（VPC）", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
      { k: "group", l: "DB サブネットグループ", t: "sel", req: true, def: "", opts: (v) => [["", "（選択）"], ...reg(S.rds.groups).filter((g) => g.vpc === v.vpc).map((g) => [g.name, g.name])] },
      { k: "pub", l: "パブリックアクセス", t: "radio", def: "no", opts: () => [["yes", "あり", "VPC の外からも DB に接続できるパブリック IP を割り当てます。"], ["no", "なし", "VPC の中からだけ接続できます。"]] },
      { k: "sg", l: "既存の VPC セキュリティグループ", t: "sel", req: true, def: "", opts: (v) => [["", "（選択）"], ...sgOpts(v.vpc)] },
      { k: "h3", t: "h", l: "追加設定" },
      { k: "bk", t: "check", def: true, cl: "自動バックアップを有効にします", d: "特定の時点への復元や、リードレプリカの作成に必要です。" },
      { k: "ret", l: "バックアップ保持期間（日）", t: "num", def: "7", show: (v) => v.bk, v: (x) => (!isInt(x) || +x < 1 ? "1以上の整数で入れてください。" : "") },
    ] }],
    done: (v) => { S.rds.dbs.push({ id: v.id.trim(), engine: v.engine, tmpl: v.tmpl, depl: v.depl, cls: v.cls, vpc: v.vpc, group: v.group, pub: v.pub === "yes", sg: v.sg, backup: v.bk ? +v.ret : 0, replicaOf: null, r: S.region }); return "データベースを作成しました"; } },
  "rds-replica": { svc: "rds", page: "rds:dbs", title: "リードレプリカを作成", submit: "リードレプリカを作成",
    steps: [{ t: "リードレプリカの設定", fields: [
      { k: "info", t: "info", html: (v, db) => `レプリケーション元：<b>${esc(db.id)}</b>（${esc(db.engine)}）<br>リードレプリカは非同期でコピーされる、読み取り専用の DB です。` },
      { k: "id", l: "DB インスタンス識別子", t: "text", req: true, def: "", ph: "例：app-db-replica", v: (x, v, db) => (+db.backup <= 0 ? "レプリケーション元の自動バックアップが無効なため、リードレプリカを作れません。" : !/^[a-z][a-z0-9-]*$/.test(x.trim()) ? "小文字の英字で始め、小文字・数字・ハイフンで入れてください。" : S.rds.dbs.some((d) => d.id === x.trim()) ? "同じ識別子の DB があります。" : "") },
      { k: "region", l: "送信先リージョン", t: "sel", def: () => S.region, opts: () => REGIONS.map(([a, b]) => [a, `${b} ${a}`]) },
      { k: "cls", l: "DB インスタンスクラス", t: "sel", def: "db.m7g.large", opts: () => ["db.t4g.micro", "db.m7g.large", "db.r7g.large"].map((x) => [x, x]) },
    ] }],
    done: (v, db) => { S.rds.dbs.push({ ...db, id: v.id.trim(), depl: "single", cls: v.cls, replicaOf: db.id, backup: 0, r: v.region }); return "リードレプリカを作成しました"; } },
  "rds-group": { svc: "rds", page: "rds:groups", title: "DB サブネットグループを作成", submit: "作成",
    steps: [{ t: "サブネットグループの詳細", fields: [
      { k: "name", l: "名前", t: "text", req: true, def: "", v: (x) => (S.rds.groups.some((g) => g.name === x.trim()) ? "同じ名前があります。" : "") },
      { k: "vpc", l: "VPC", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
      { k: "subnets", l: "サブネット", t: "multi", req: true, def: [], opts: (v) => S.vpc.subnets.filter((s) => s.vpc === v.vpc).map((s) => [s.id, `${s.az} | ${nm(s)}`]), v: (x) => (new Set(x.map((s) => subOf(s)?.az)).size < 2 ? "2つ以上のアベイラビリティーゾーンのサブネットを選びます。" : "") },
    ] }],
    done: (v) => { S.rds.groups.push({ name: v.name.trim(), vpc: v.vpc, subnets: v.subnets, r: S.region }); return "DB サブネットグループを作成しました"; } },

  "sns-topic": { svc: "sns", page: "sns:topics", title: "トピックの作成", submit: "トピックの作成",
    steps: [{ t: "詳細", fields: [
      { k: "type", l: "タイプ", t: "radio", req: true, def: "", d: "トピックの作成後にタイプは変えられません。", opts: () => [["fifo", "FIFO（先入れ先出し）", "順序を厳密に守り、重複を除きます。購読できるのは SQS キューです。"], ["standard", "スタンダード", "SQS・Lambda・HTTP(S)・SMS・Eメールなどに配信できます。"]] },
      { k: "name", l: "名前", t: "text", req: true, def: "", ph: "例：ops-alerts", v: (x, v) => (v.type === "fifo" && !x.trim().endsWith(".fifo") ? "FIFO トピックの名前は .fifo で終わる必要があります。" : !/^[\w.-]+$/.test(x.trim()) ? "英数字・ハイフン・アンダースコアで入れてください。" : S.sns.topics.some((t) => t.name === x.trim() && t.r === S.region) ? "同じ名前のトピックがあります。" : "") },
      { k: "disp", l: "表示名 - オプション", t: "text", def: "" },
    ] }],
    done: (v) => { S.sns.topics.push({ name: v.name.trim(), type: v.type, arn: `arn:aws:sns:${S.region}:${ACCOUNT}:${v.name.trim()}`, r: S.region }); return "トピックを作成しました"; } },
  "sns-sub": { svc: "sns", page: "sns:subs", title: "サブスクリプションの作成", submit: "サブスクリプションの作成",
    steps: [{ t: "詳細", fields: [
      { k: "topic", l: "トピック ARN", t: "sel", req: true, def: "", opts: () => [["", "（トピックを選択）"], ...reg(S.sns.topics).map((t) => [t.arn, t.arn])] },
      { k: "proto", l: "プロトコル", t: "sel", req: true, def: "", opts: () => [["", "（選択）"], ...Object.entries(PROTOS)], v: (x, v) => (S.sns.topics.find((t) => t.arn === v.topic)?.type === "fifo" && x !== "sqs" ? "FIFO トピックを購読できるのは Amazon SQS のキューだけです。" : "") },
      { k: "ep", l: "エンドポイント", t: "text", req: true, def: "", ph: "例：ops@example.com", show: (v) => v.proto !== "sqs", v: (x, v) => (v.proto.startsWith("email") && !isEmail(x) ? "Eメールアドレスの形で入れてください。" : "") },
      { k: "epq", l: "エンドポイント（SQS キュー）", t: "sel", req: true, def: "", d: "メッセージを届ける SQS キューを選びます。", show: (v) => v.proto === "sqs", opts: () => [["", "（キューを選択）"], ...reg(S.sqs.queues).map((q) => [q.arn, q.arn])] },
    ] }],
    done: (v) => { const sq = v.proto === "sqs"; S.sns.subs.push({ id: newId("sub"), topic: v.topic, proto: v.proto, ep: sq ? v.epq : v.ep.trim(), status: sq ? "confirmed" : "pending", r: S.region }); return sq ? "サブスクリプションを作成しました（同じアカウントの SQS は、確認なしで有効になります）" : "サブスクリプションを作成しました（確認保留中）"; } },

  "cw-alarm": { svc: "cw", page: "cw:alarms", title: "アラームの作成", submit: "アラームの作成",
    steps: [
      { t: "メトリクスと条件の指定", fields: [
        { k: "metric", l: "メトリクス", t: "sel", req: true, def: "", d: "EC2 > インスタンス別メトリクス から選びます。", opts: () => [["", "（メトリクスを選択）"], ...reg(S.ec2.instances).flatMap((i) => ["CPUUtilization", "NetworkIn", "StatusCheckFailed"].map((m) => [`${i.id}|${m}`, `EC2 > インスタンス別メトリクス > ${i.name || i.id}（${i.id}） > ${m}`]))] },
        { k: "stat", l: "統計", t: "sel", def: "平均", opts: () => ["平均", "合計", "最大", "最小", "サンプル数"].map((x) => [x, x]) },
        { k: "period", l: "期間", t: "sel", def: "300", opts: () => Object.entries(PERIODS) },
        { k: "h1", t: "h", l: "条件" },
        { k: "tht", l: "しきい値の種類", t: "radio", def: "static", opts: () => [["static", "静的", "値をしきい値として使います。"], ["anomaly", "異常検出", "この練習では使いません。", true]] },
        { k: "cmp", l: "メトリクスが次の場合にアラームを出す", t: "radio", req: true, def: "", opts: () => [[">", "より大きい（>）"], [">=", "以上（>=）"], ["<=", "以下（<=）"], ["<", "より小さい（<）"]] },
        { k: "th", l: "… よりも（しきい値）", t: "num", req: true, def: "", v: (x) => (isNaN(+x) || String(x).trim() === "" ? "数字で入れてください。" : "") },
      ] },
      { t: "アクションの設定", fields: [
        { k: "state", l: "アラーム状態トリガー", t: "radio", def: "ALARM", opts: () => [["ALARM", "アラーム状態", "メトリクスがしきい値を超えたとき"], ["OK", "OK", "メトリクスがしきい値の範囲に戻ったとき"], ["INSUFFICIENT_DATA", "データ不足", "判定に足りるデータがないとき"]] },
        { k: "topic", l: "SNS トピックの選択（次の SNS トピックに通知を送信）", t: "sel", def: "", opts: () => [["", "通知を送らない"], ...reg(S.sns.topics).map((t) => [t.arn, t.name])] },
      ] },
      { t: "名前と説明を追加", fields: [
        { k: "name", l: "アラーム名", t: "text", req: true, def: "", ph: "例：web-1-cpu-high", v: (x) => (S.cw.alarms.some((a) => a.name === x.trim()) ? "同じ名前のアラームがあります。" : "") },
        { k: "desc", l: "アラームの説明 - オプション", t: "area", def: "" },
      ] },
      { t: "プレビューと作成", fields: [{ k: "sum", t: "info", html: (v) => `メトリクス：${esc(v.metric.split("|")[1] || "")}（${esc(S.ec2.instances.find((i) => i.id === v.metric.split("|")[0])?.name || "")}）<br>条件：${esc(v.stat)}・${esc(PERIODS[v.period])}・${esc(v.cmp)} ${esc(v.th)}<br>アクション：${esc(STATES[v.state])}のとき ${esc(v.topic ? v.topic.split(":").pop() : "通知なし")}<br>名前：${esc(v.name)}` }] },
    ],
    done: (v) => { const [inst, metric] = v.metric.split("|"); S.cw.alarms.push({ name: v.name.trim(), inst, metric, stat: v.stat, period: v.period, cmp: v.cmp, th: String(v.th).trim(), state: v.state, topic: v.topic, r: S.region }); return "アラームを作成しました"; } },

  "budget-create": { svc: "budgets", page: "budgets:list", title: "予算を作成", submit: "予算を作成",
    steps: [
      { t: "予算タイプを選択", fields: [
        { k: "setup", l: "予算の設定", t: "radio", def: "template", opts: () => [["template", "テンプレートを使用（シンプル）", "おすすめの設定ですぐ作ります。"], ["custom", "カスタマイズ（アドバンスト）", "予算のタイプ・期間・アラートを自分で決めます。"]], v: (x) => (x === "template" ? "この練習では「カスタマイズ（アドバンスト）」を選んで、一つずつ設定します。" : "") },
        { k: "type", l: "予算タイプ", t: "radio", req: true, def: "", show: (v) => v.setup === "custom", opts: () => [["cost", "コスト予算 - 推奨", "使った金額を予算と比べます。"], ["usage", "使用量予算", "使った量（時間・GB など）を比べます。"], ["sp", "Savings Plans 予算"], ["ri", "リザベーション予算"]] },
      ] },
      { t: "予算を設定", fields: [
        { k: "name", l: "予算名", t: "text", req: true, def: "", ph: "例：monthly-budget", v: (x) => (S.budgets.some((b) => b.name === x.trim()) ? "同じ名前の予算があります。" : "") },
        { k: "period", l: "期間", t: "sel", def: "月別", opts: () => ["日別", "月別", "四半期別", "年別"].map((x) => [x, x]) },
        { k: "renew", l: "予算更新のタイプ", t: "radio", def: "定期予算", opts: () => [["定期予算", "定期予算", "期間ごとにリセットされます。"], ["有効期限付き予算", "有効期限付き予算", "終了日で終わります。"]] },
        { k: "method", l: "予算設定方法", t: "radio", def: "固定", opts: () => [["固定", "固定", "毎期間同じ予算額。"], ["計画", "計画"], ["自動調整", "自動調整"]] },
        { k: "amount", l: "予算額（USD）", t: "num", req: true, def: "", v: (x) => (isNaN(+x) || +x <= 0 ? "金額を数字で入れてください。" : "") },
      ] },
      { t: "アラートを設定", fields: [
        { k: "alerts", l: "アラートのしきい値", t: "grid", add: "アラートのしきい値を追加", req: true, blank: () => ({ th: "", kind: "actual", email: "" }),
          cols: [{ k: "th", l: "しきい値（予算額の%）", t: () => "text", ph: "例：80" }, { k: "kind", l: "トリガー", t: () => "sel", opts: () => [["actual", "実際"], ["forecast", "予測"]] }, { k: "email", l: "Eメール受信者", t: () => "text", ph: "例：ops@example.com" }],
          v: (rows) => { for (const r of rows) { if (isNaN(+r.th) || +r.th <= 0) return "しきい値を数字（%）で入れてください。"; if (!isEmail(r.email)) return "Eメール受信者をメールアドレスの形で入れてください。"; } return ""; } },
      ] },
      { t: "確認", fields: [{ k: "sum", t: "info", html: (v) => `${esc(BTYPES[v.type])}「${esc(v.name)}」 ・ ${esc(v.period)} ・ ${esc(v.renew)} ・ ${esc(v.amount)} USD<br>アラート：${v.alerts.map((a) => `${esc(a.th)}%（${a.kind === "actual" ? "実際" : "予測"}）→ ${esc(a.email)}`).join("、") || "なし"}` }] },
    ],
    init: () => ({ alerts: [] }),
    done: (v) => { S.budgets.push({ name: v.name.trim(), type: v.type, period: v.period, renew: v.renew, method: v.method, amount: String(v.amount).trim(), alerts: v.alerts.map((a) => ({ th: String(a.th).trim(), kind: a.kind, email: a.email.trim() })) }); return "予算を作成しました"; } },
};
// 「テンプレートを変更」は作成フォームと同じ項目（光らせ先も同じ data-form）
FORMS["lt-edit"] = { ...FORMS["lt-create"], as: "lt-create", title: "テンプレートを変更（新しいバージョンを作成）", submit: "テンプレートのバージョンを作成",
  init: (lt) => ({ name: lt.name, ami: lt.ami, type: lt.type, key: lt.key, subnet: lt.subnet, sg: lt.sg, profile: lt.profile, ud: lt.ud }),
  done: (v, lt) => { Object.assign(lt, { ami: v.ami, type: v.type, key: v.key, subnet: v.subnet, sg: v.sg, profile: v.profile, ud: v.ud }); lt.ver += 1; return `新しいバージョン ${lt.ver} を作成し、デフォルトにしました`; } };

/* ---------- 追加したサービスの作成・編集フォーム ---------- */
const uuid = () => { const h = () => Math.random().toString(16).slice(2, 6).padEnd(4, "0"); return `${h()}${h()}-${h()}-4${h().slice(1)}-8${h().slice(1)}-${h()}${h()}${h()}`; };
const hexId = (n = 13) => Array.from({ length: n }, () => "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(Math.random() * 34)]).join("");
const princOpts = (row) => { const o = [["*", "*（全員・パブリック）"], ...S.iam.roles.map((r) => [`role:${r.name}`, `arn:aws:iam::${ACCOUNT}:role/${r.name}`]), ...S.cf.dists.map((d) => [`cf:${d.id}`, `CloudFront ディストリビューション ${d.id}`])]; if (row?.pr && !o.some((x) => x[0] === row.pr)) o.push([row.pr, `${row.pr}（存在しません）`]); return o; };
const lambdaRoles = () => S.iam.roles.filter((r) => r.trust.kind === "service" && r.trust.svc === "Lambda");
const FN_CFG = [
  { k: "timeout", l: "タイムアウト（秒）", t: "num", req: true, def: "3", d: "関数が1回に実行できる最大の時間です。この時間を過ぎると、強制的に終了します。", v: (x) => (!isInt(x) || +x < 1 ? "1 以上の整数で入れてください。" : "") },
  { k: "mem", l: "メモリ（MB）", t: "sel", def: "128", d: "メモリを増やすと、割り当てられる CPU も増えます。", opts: () => ["128", "256", "512", "1024"].map((x) => [x, x]) },
  { k: "env", l: "環境変数 TABLE_NAME の値 - オプション", t: "text", def: "", ph: "例：orders" },
  { k: "h1", t: "h", l: "VPC" },
  { k: "vpc", l: "VPC", t: "sel", def: "", opts: () => [["", "VPC なし"], ...vpcOpts()] },
  { k: "subnets", l: "サブネット", t: "multi", req: true, def: [], show: (v) => !!v.vpc, d: "関数を置くサブネットを選びます。2つ以上の AZ にすると、AZ の障害に強くなります。", opts: (v) => S.vpc.subnets.filter((s) => s.vpc === v.vpc).map((s) => [s.id, `${s.az} | ${nm(s)}`, s.cidr]) },
  { k: "sg", l: "セキュリティグループ", t: "sel", req: true, def: "", show: (v) => !!v.vpc, opts: (v) => [["", "（選択）"], ...sgOpts(v.vpc)] },
];
const SQS_CFG = [
  { k: "vt", l: "可視性タイムアウト（秒）", t: "num", req: true, def: "30", d: "メッセージを受信したあと、ほかのコンシューマーから見えなくなる時間です。処理にかかる時間より長くします。", v: (x) => (!isInt(x) ? "整数で入れてください。" : "") },
  { k: "wait", l: "受信メッセージの待機時間（秒）", t: "num", req: true, def: "0", d: "0 はショートポーリング、1 以上でロングポーリング（メッセージが来るまで待ちます）。", v: (x) => (!isInt(x) || +x > 20 ? "0〜20 の整数で入れてください。" : "") },
  { k: "h1", t: "h", l: "デッドレターキュー" },
  { k: "dlq", t: "check", def: false, cl: "デッドレターキューを有効にする", d: "何度受信しても処理が終わらなかったメッセージを、別のキューへ退避します。" },
  { k: "dlqq", l: "デッドレターキュー", t: "sel", req: true, def: "", show: (v) => !!v.dlq, opts: () => [["", "（キューを選択）"], ...reg(S.sqs.queues).map((q) => [q.name, `${q.name}（${q.type === "fifo" ? "FIFO" : "標準"}）`])], v: (x, v) => (S.sqs.queues.find((q) => q.name === x)?.type !== v.type ? "デッドレターキューは、元のキューと同じタイプ（標準は標準、FIFO は FIFO）にします。" : x === v.name ? "自分自身はデッドレターキューにできません。" : "") },
  { k: "maxr", l: "最大受信数", t: "num", req: true, def: "3", show: (v) => !!v.dlq, d: "この回数受信しても削除されないメッセージを、デッドレターキューへ送ります。", v: (x) => (!isInt(x) || +x < 1 ? "1 以上の整数で入れてください。" : "") },
];
Object.assign(FORMS, {
  "iam-attach": { svc: "iam", page: "iam:roles", title: "許可を管理", submit: "変更を保存",
    init: (r) => ({ pol: [...r.policies] }),
    steps: [{ t: "許可ポリシーをアタッチ", fields: [{ k: "pol", l: "許可ポリシー", t: "multi", search: true, def: [], d: "付けるポリシーにチェックします。外すと、ロールから取り除かれます。", opts: () => policyOpts() }] }],
    done: (v, r) => { r.policies = [...v.pol]; return "許可を更新しました"; } },
  "s3-policy": { svc: "s3", page: "s3:buckets", title: "バケットポリシーを編集", submit: "変更の保存",
    init: (b) => ({ st: (b.policy || []).map((x) => ({ ...x })) }),
    steps: [{ t: "ポリシー", fields: [{ k: "st", l: "ステートメント", t: "grid", add: "ステートメントを追加", blank: () => ({ eff: "Allow", pr: "", act: "s3:GetObject" }),
      cols: [{ k: "eff", l: "効果", t: () => "sel", opts: () => [["Allow", "許可（Allow）"], ["Deny", "拒否（Deny）"]] }, { k: "pr", l: "プリンシパル", t: () => "sel", opts: (row) => [["", "（選択）"], ...princOpts(row)] }, { k: "act", l: "アクション", t: () => "sel", opts: () => [["s3:GetObject", "s3:GetObject（読み取り）"], ["s3:PutObject", "s3:PutObject（書き込み）"], ["s3:*", "s3:*（すべて）"]] }],
      v: (rows) => (rows.some((r) => !r.pr) ? "プリンシパルを選んでください。" : "") }] }],
    done: (v, b) => { b.policy = v.st.map((x) => ({ eff: x.eff, pr: x.pr, act: x.act })); return "バケットポリシーを保存しました"; } },
  "s3-repl": { svc: "s3", page: "s3:buckets", title: "レプリケーションルールを作成", submit: "ルールの作成",
    steps: [{ t: "レプリケーションルール", fields: [
      { k: "info", t: "info", html: (v, b) => `コピー元：<b>${esc(b.name)}</b>（${esc(regName(b.r))}）` },
      { k: "name", l: "レプリケーションルール名", t: "text", req: true, def: "", ph: "例：to-osaka" },
      { k: "scope", l: "ルールスコープ", t: "radio", def: "all", opts: () => [["all", "バケット内のすべてのオブジェクトに適用"], ["prefix", "フィルターで制限", "この練習では使いません。", true]] },
      { k: "dest", l: "送信先のバケット", t: "sel", req: true, def: "", d: "別のリージョンのバケットを選ぶと、クロスリージョンレプリケーション（CRR）になります。", opts: (v, b) => [["", "（バケットを選択）"], ...S.s3.buckets.filter((x) => x !== b).map((x) => [x.name, `${x.name}（${regName(x.r)}）`])],
        v: (x, v, b) => { const d = S.s3.buckets.find((y) => y.name === x); return !b.ver ? "コピー元のバケットでバージョニングが有効になっていません。レプリケーションには、コピー元とコピー先の両方でバージョニングが必要です。" : d && !d.ver ? "送信先のバケットでバージョニングが有効になっていません。レプリケーションには、コピー元とコピー先の両方でバージョニングが必要です。" : ""; } },
      { k: "role", t: "info", html: () => "IAM ロール：S3 がコピーに使う新しいロールを、自動で作成します。" },
    ] }],
    done: (v, b) => { b.repl = { name: v.name.trim(), dest: v.dest }; return "レプリケーションルールを作成しました（有効にする前からあるオブジェクトは、自動ではコピーされません）"; } },
  "eip-assoc": { svc: "vpc", page: "vpc:eips", title: "Elastic IP アドレスの関連付け", submit: "関連付ける",
    steps: [{ t: "関連付け", fields: [{ k: "info", t: "info", html: (v, e) => `Elastic IP：<b>${esc(e.ip)}</b>（${esc(e.id)}）` }, { k: "inst", l: "インスタンス", t: "sel", req: true, def: "", opts: () => [["", "（インスタンスを選択）"], ...reg(S.ec2.instances).map((i) => [i.id, `${i.name || i.id}（${i.id}）`])] }] }],
    done: (v, e) => { const i = S.ec2.instances.find((x) => x.id === v.inst); S.vpc.eips.forEach((x) => { if (x.inst === i.id) x.inst = ""; }); e.inst = i.id; i.pub = e.ip; return "Elastic IP アドレスを関連付けました"; } },
  "vpce-create": { svc: "vpc", page: "vpc:endpoints", title: "エンドポイントを作成", submit: "エンドポイントを作成",
    steps: [{ t: "エンドポイントの設定", fields: [
      { k: "name", l: "名前タグ - オプション", t: "text", def: "", ph: "例：s3-endpoint" },
      { k: "svc", l: "サービス", t: "sel", req: true, def: "", d: "S3 には、ゲートウェイ型とインターフェイス型の両方があります。", opts: () => [["", "（サービスを選択）"], ...[["s3", "gateway", "Gateway"], ["s3", "interface", "Interface"], ["dynamodb", "gateway", "Gateway"], ["ssm", "interface", "Interface"]].map(([n, k, t]) => [`${n}|${k}`, `com.amazonaws.${S.region}.${n}（${t}）`])] },
      { k: "vpc", l: "VPC", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
      { k: "rtbs", l: "ルートテーブル", t: "multi", req: true, def: [], show: (v) => v.svc.endsWith("|gateway"), d: "選んだルートテーブルに、このサービス向けの経路が自動で追加されます。", opts: (v) => S.vpc.rtbs.filter((t) => t.vpc === v.vpc).map((t) => [t.id, `${t.id}（${t.name || "メイン"}）`, t.main ? "メインルートテーブル" : `関連付け：${t.assoc.map((a) => subOf(a)?.name || a).join(", ") || "なし"}`]) },
      { k: "subnets", l: "サブネット", t: "multi", req: true, def: [], show: (v) => v.svc.endsWith("|interface"), opts: (v) => S.vpc.subnets.filter((s) => s.vpc === v.vpc).map((s) => [s.id, `${s.az} | ${nm(s)}`, s.cidr]) },
      { k: "sg", l: "セキュリティグループ", t: "sel", req: true, def: "", show: (v) => v.svc.endsWith("|interface"), opts: (v) => [["", "（選択）"], ...sgOpts(v.vpc)] },
    ] }],
    done: (v) => { const [n, kind] = v.svc.split("|"); const e = { id: newId("vpce"), name: v.name.trim(), svcName: `com.amazonaws.${S.region}.${n}`, kind, vpc: v.vpc, rtbs: kind === "gateway" ? v.rtbs : [], subnets: kind === "interface" ? v.subnets : [], sg: kind === "interface" ? v.sg : "", r: S.region }; S.vpc.endpoints.push(e); if (kind === "gateway") S.vpc.rtbs.filter((t) => v.rtbs.includes(t.id)).forEach((t) => t.routes.push({ dest: e.svcName, target: e.id })); return "エンドポイントを作成しました"; } },
  "fn-create": { svc: "lambda", page: "lambda:fns", title: "関数を作成", submit: "関数を作成",
    steps: [{ t: "基本的な情報", fields: [
      { k: "name", l: "関数名", t: "text", req: true, def: "", ph: "例：orders-fn", v: (x) => (!/^[\w-]+$/.test(x) ? "英数字・ハイフン・アンダースコアで入れてください。" : S.lambda.fns.some((f) => f.name === x) ? "同じ名前の関数があります。" : "") },
      { k: "runtime", l: "ランタイム", t: "sel", def: "Python 3.13", opts: () => ["Python 3.13", "Node.js 22.x", "Java 21"].map((x) => [x, x]) },
      { k: "role", l: "実行ロール", t: "sel", req: true, def: "", d: "Lambda を信頼しているロールだけが一覧に出ます。", opts: () => [["", "（既存のロールを選択）"], ...lambdaRoles().map((r) => [r.name, r.name])] },
      ...FN_CFG,
    ] }],
    done: (v) => { S.lambda.fns.push({ name: v.name.trim(), runtime: v.runtime, role: v.role, timeout: String(v.timeout).trim(), mem: v.mem, env: v.env.trim(), vpc: v.vpc, subnets: v.vpc ? v.subnets : [], sg: v.vpc ? v.sg : "", ext: 0, desc: "", r: S.region }); return "関数を作成しました"; } },
  "fn-edit": { svc: "lambda", page: "lambda:fns", as: "fn-create", title: "設定を編集", submit: "保存",
    init: (f) => ({ role: f.role, timeout: f.timeout, mem: f.mem, env: f.env, vpc: f.vpc || "", subnets: [...f.subnets], sg: f.sg || "" }),
    steps: [{ t: "基本設定と VPC", fields: [{ k: "role", l: "実行ロール", t: "sel", req: true, def: "", d: "関数が AWS のほかのサービスを使うときの権限です。Lambda を信頼しているロールだけが出ます。", opts: () => [["", "（ロールを選択）"], ...lambdaRoles().map((r) => [r.name, r.name])] }, ...FN_CFG] }],
    done: (v, f) => { Object.assign(f, { role: v.role, timeout: String(v.timeout).trim(), mem: v.mem, env: v.env.trim(), vpc: v.vpc, subnets: v.vpc ? v.subnets : [], sg: v.vpc ? v.sg : "" }); return "設定を保存しました"; } },
  "api-create": { svc: "apigw", page: "apigw:apis", title: "API を作成", submit: "API を作成",
    init: () => ({ routes: [] }),
    steps: [{ t: "API の設定", fields: [
      { k: "kind", l: "API のタイプ", t: "radio", req: true, def: "", opts: () => [["http", "HTTP API", "低コスト・低遅延でシンプル。Lambda などへのプロキシ向け。"], ["rest", "REST API", "API キー・使用量プラン・キャッシュ・リクエスト検証など、豊富な機能。"], ["ws", "WebSocket API", "この練習では使いません。", true]] },
      { k: "name", l: "API 名", t: "text", req: true, def: "", ph: "例：orders-api", v: (x) => (S.apigw.apis.some((a) => a.name === x) ? "同じ名前の API があります。" : "") },
      { k: "auth", l: "認可", t: "radio", def: "none", opts: () => [["none", "なし", "URL を知っていれば、誰でも呼べます。"], ["iam", "IAM 認可", "呼び出す側の IAM の権限で判定します。"], ["jwt", "JWT オーソライザー", "この練習では使いません。", true]] },
      { k: "routes", l: "ルート（メソッドとパス → Lambda 関数）", t: "grid", add: "ルートを追加", req: true, blank: () => ({ method: "GET", path: "", fn: "" }),
        cols: [{ k: "method", l: "メソッド", t: () => "sel", opts: () => ["GET", "POST", "PUT", "DELETE"].map((x) => [x, x]) }, { k: "path", l: "パス", t: () => "text", ph: "例：/orders/{id}" }, { k: "fn", l: "統合（Lambda 関数）", t: () => "sel", opts: () => [["", "（関数を選択）"], ...reg(S.lambda.fns).map((f) => [f.name, f.name])] }],
        v: (rows) => { for (const r of rows) { if (!r.path.trim().startsWith("/")) return "パスは / から始めます（例：/orders）。"; if (!r.fn) return "統合先の Lambda 関数を選んでください。"; } return ""; } },
    ] }],
    done: (v) => { S.apigw.apis.push({ name: v.name.trim(), kind: v.kind, auth: v.auth, routes: v.routes.map((r) => ({ method: r.method, path: r.path.trim(), fn: r.fn })), r: S.region }); return "API を作成しました"; } },
  "ddb-create": { svc: "ddb", page: "ddb:tables", title: "テーブルの作成", submit: "テーブルの作成",
    steps: [{ t: "テーブルの詳細", fields: [
      { k: "name", l: "テーブル名", t: "text", req: true, def: "", ph: "例：orders", v: (x) => (!/^[\w.-]{3,}$/.test(x) ? "3 文字以上の英数字・「_ . -」で入れてください。" : S.ddb.tables.some((t) => t.name === x) ? "同じ名前のテーブルがあります。" : "") },
      { k: "pk", l: "パーティションキー", t: "text", req: true, def: "", ph: "例：orderId", d: "データを分散して保存する単位になるキーです。作ったあとは変えられません。" },
      { k: "pkt", l: "パーティションキーの型", t: "sel", def: "S", opts: () => [["S", "文字列"], ["N", "数値"], ["B", "バイナリ"]] },
      { k: "sk", l: "ソートキー - オプション", t: "text", def: "" },
      { k: "mode", l: "キャパシティーモード", t: "radio", req: true, def: "", opts: () => [["ondemand", "オンデマンド", "読み書きの量に合わせて自動で拡張し、使った分だけ課金。アクセスが予測しにくいときに向きます。"], ["provisioned", "プロビジョンド", "読み書きの容量を事前に決めます。アクセスが安定していて予測できるときに向きます。"]] },
      { k: "rcu", l: "読み取りキャパシティーユニット", t: "num", def: "5", show: (v) => v.mode === "provisioned" },
      { k: "wcu", l: "書き込みキャパシティーユニット", t: "num", def: "5", show: (v) => v.mode === "provisioned" },
      { k: "pitr", t: "check", def: false, cl: "ポイントインタイムリカバリ（PITR）を有効にする", d: "誤った書き込みや削除に備え、過去の任意の時点（直近の一定期間）にテーブルを復元できます。" },
    ] }],
    done: (v) => { S.ddb.tables.push({ name: v.name.trim(), pk: v.pk.trim(), pkt: v.pkt, sk: v.sk.trim(), mode: v.mode, rcu: v.rcu, wcu: v.wcu, pitr: !!v.pitr, r: S.region }); return "テーブルを作成しました"; } },
  "sqs-create": { svc: "sqs", page: "sqs:queues", title: "キューを作成", submit: "キューを作成",
    steps: [{ t: "キューの詳細", fields: [
      { k: "type", l: "タイプ", t: "radio", req: true, def: "", d: "キューを作成したあとに、タイプは変えられません。", opts: () => [["standard", "標準", "ほぼ無制限のスループット。少なくとも1回の配信で、順序は保証されません。"], ["fifo", "FIFO", "先入れ先出し。順序を守り、重複を除きます。名前は .fifo で終わります。"]] },
      { k: "name", l: "名前", t: "text", req: true, def: "", ph: "例：orders-queue", v: (x, v) => (v.type === "fifo" && !x.endsWith(".fifo") ? "FIFO キューの名前は .fifo で終わる必要があります。" : !/^[\w.-]+$/.test(x) ? "英数字・ハイフン・アンダースコアで入れてください。" : S.sqs.queues.some((q) => q.name === x) ? "同じ名前のキューがあります。" : "") },
      ...SQS_CFG,
    ] }],
    done: (v) => { S.sqs.queues.push({ name: v.name.trim(), type: v.type, vt: String(v.vt).trim(), wait: String(v.wait).trim(), dlq: v.dlq ? v.dlqq : "", maxr: v.dlq ? String(v.maxr).trim() : "", arn: `arn:aws:sqs:${S.region}:${ACCOUNT}:${v.name.trim()}`, allow: [], r: S.region }); return "キューを作成しました"; } },
  "sqs-edit": { svc: "sqs", page: "sqs:queues", as: "sqs-create", title: "キューを編集", submit: "保存",
    init: (q) => ({ type: q.type, name: q.name, vt: q.vt, wait: q.wait, dlq: !!q.dlq, dlqq: q.dlq, maxr: q.maxr || "3" }),
    steps: [{ t: "設定", fields: SQS_CFG }],
    done: (v, q) => { Object.assign(q, { vt: String(v.vt).trim(), wait: String(v.wait).trim(), dlq: v.dlq ? v.dlqq : "", maxr: v.dlq ? String(v.maxr).trim() : "" }); return "キューを更新しました"; } },
  "sqs-policy": { svc: "sqs", page: "sqs:queues", title: "アクセスポリシーを編集", submit: "保存",
    steps: [{ t: "メッセージの送信を許可する相手", fields: [{ k: "info", t: "info", html: (v, q) => `キュー：<b>${esc(q.name)}</b><br>SNS のトピックからメッセージを受け取るには、そのトピックの送信を、ここで許可します。` }, { k: "topic", l: "送信を許可する SNS トピック", t: "sel", req: true, def: "", opts: () => [["", "（選択）"], ["*", "すべての送信元（非推奨）"], ...reg(S.sns.topics).map((t) => [t.arn, t.arn]), ["__clear", "許可をすべて消す"]] }] }],
    done: (v, q) => { if (v.topic === "__clear") q.allow = []; else if (!q.allow.includes(v.topic)) q.allow.push(v.topic); return "アクセスポリシーを保存しました"; } },
  "kms-create": { svc: "kms", page: "kms:keys", title: "キーを作成", submit: "キーを作成",
    steps: [
      { t: "キーを設定", fields: [
        { k: "type", l: "キーのタイプ", t: "radio", req: true, def: "", opts: () => [["symmetric", "対称", "暗号化と復号に、同じ1つの鍵を使います。ほとんどの AWS サービスの暗号化はこちらです。"], ["asymmetric", "非対称", "公開鍵と秘密鍵のペアです。署名・検証や、AWS の外での暗号化に使います。"]] },
        { k: "usage", l: "キーの使用法", t: "radio", req: true, def: "", opts: () => [["encrypt-decrypt", "暗号化と復号"], ["sign-verify", "署名と検証"]], v: (x, v) => (v.type === "symmetric" && x !== "encrypt-decrypt" ? "対称キーは「暗号化と復号」にだけ使えます。" : "") },
      ] },
      { t: "ラベルを追加", fields: [
        { k: "alias", l: "エイリアス", t: "text", req: true, def: "", ph: "例：app-data-key", v: (x) => (!/^[\w/-]+$/.test(x) ? "英数字・「_ / -」で入れてください。" : S.kms.keys.some((k) => k.alias === x) ? "同じエイリアスのキーがあります。" : "") },
        { k: "desc", l: "説明 - オプション", t: "text", def: "" },
      ] },
      { t: "キー管理アクセス許可を定義", fields: [{ k: "admins", l: "キー管理者", t: "multi", def: [], d: "キーを管理（無効化・削除予定・ポリシーの変更）できるロールです。暗号化・復号には使えません。", opts: () => S.iam.roles.map((r) => [r.name, r.name, r.desc]) }] },
      { t: "キー使用アクセス許可を定義", fields: [{ k: "users", l: "このアカウントのキーユーザー", t: "multi", def: [], d: "このキーで暗号化・復号できるロールです。", opts: () => S.iam.roles.map((r) => [r.name, r.name, r.desc]) }] },
      { t: "確認", fields: [{ k: "sum", t: "info", html: (v) => `タイプ：${esc(v.type === "symmetric" ? "対称" : "非対称")}（${esc(v.usage === "encrypt-decrypt" ? "暗号化と復号" : "署名と検証")}）<br>エイリアス：${esc(v.alias)}<br>キー管理者：${esc(v.admins.join(", ") || "なし")}<br>キーユーザー：${esc(v.users.join(", ") || "なし")}` }] },
    ],
    done: (v) => { S.kms.keys.push({ id: uuid(), alias: v.alias.trim(), type: v.type, usage: v.usage, desc: v.desc.trim(), admins: v.admins, users: v.users, rot: false, r: S.region }); return "キーを作成しました（自動キーローテーションは、作成後に有効にします）"; } },
  "kms-rot": { svc: "kms", page: "kms:keys", title: "キーのローテーションを編集", submit: "保存",
    init: (k) => ({ rot: k.rot }),
    steps: [{ t: "自動キーローテーション", fields: [{ k: "rot", t: "check", def: false, cl: "自動キーローテーションを有効にする", d: "鍵の素材が定期的に入れ替わります。以前の素材で暗号化したデータも、そのまま復号できます。" }] }],
    done: (v, k) => { k.rot = !!v.rot; return "保存しました"; } },
  "backup-vault": { svc: "backup", page: "backup:vaults", title: "バックアップボールトを作成", submit: "バックアップボールトを作成",
    steps: [{ t: "ボールトの設定", fields: [
      { k: "name", l: "バックアップボールト名", t: "text", req: true, def: "", ph: "例：prod-vault", v: (x) => (S.backup.vaults.some((b) => b.name === x) ? "同じ名前のボールトがあります。" : "") },
      { k: "key", l: "暗号化キー", t: "sel", def: "aws/backup", opts: () => [["aws/backup", "aws/backup（AWS マネージドキー）"], ...S.kms.keys.map((k) => [k.id, `カスタマーマネージドキー（${k.alias}）`])] },
    ] }],
    done: (v) => { S.backup.vaults.push({ name: v.name.trim(), key: v.key, r: S.region }); return "バックアップボールトを作成しました"; } },
  "backup-plan": { svc: "backup", page: "backup:plans", title: "バックアッププランを作成", submit: "プランを作成",
    steps: [
      { t: "バックアップルールを設定", fields: [
        { k: "name", l: "バックアッププラン名", t: "text", req: true, def: "", ph: "例：daily-plan", v: (x) => (S.backup.plans.some((p) => p.name === x) ? "同じ名前のプランがあります。" : "") },
        { k: "rname", l: "バックアップルール名", t: "text", req: true, def: "", ph: "例：daily-rule" },
        { k: "freq", l: "バックアップ頻度", t: "radio", def: "daily", opts: () => [["daily", "毎日"], ["weekly", "毎週"], ["monthly", "毎月"]] },
        { k: "ret", l: "保持期間（日）", t: "num", req: true, def: "35", d: "この日数を過ぎたバックアップは、自動で削除されます。", v: (x) => (!isInt(x) || +x < 1 ? "1 以上の整数で入れてください。" : "") },
        { k: "vault", l: "バックアップボールト", t: "sel", req: true, def: "", opts: () => [["", "（ボールトを選択）"], ...reg(S.backup.vaults).map((b) => [b.name, b.name])] },
        { k: "copy", l: "別のリージョンへコピー - オプション", t: "sel", def: "", d: "リージョン全体の障害に備えるときに使います（実際にはコピー先のボールトも指定します）。", opts: () => [["", "コピーしない"], ...REGIONS.filter(([a]) => a !== TOKYO).map(([a, b]) => [a, `${b} ${a}`])] },
      ] },
      { t: "リソースを割り当てる", fields: [
        { k: "aname", l: "リソース割り当て名", t: "text", req: true, def: "", ph: "例：daily-resources" },
        { k: "tagk", l: "タグのキー", t: "text", req: true, def: "", ph: "例：backup", d: "このタグが付いたリソースが、自動でバックアップの対象になります。" },
        { k: "tagv", l: "タグの値", t: "text", req: true, def: "", ph: "例：daily" },
      ] },
    ],
    done: (v) => { S.backup.plans.push({ name: v.name.trim(), rules: [{ name: v.rname.trim(), freq: v.freq, ret: String(v.ret).trim(), vault: v.vault, copy: v.copy }], assign: { name: v.aname.trim(), k: v.tagk.trim(), v: v.tagv.trim() }, r: S.region }); return "バックアッププランを作成しました"; } },
  "efs-create": { svc: "efs", page: "efs:fs", title: "ファイルシステムを作成", submit: "ファイルシステムを作成",
    steps: [{ t: "ファイルシステムの設定", fields: [
      { k: "name", l: "名前 - オプション", t: "text", def: "", ph: "例：shared-files" },
      { k: "perf", l: "パフォーマンスモード", t: "radio", def: "general", opts: () => [["general", "汎用", "ほとんどの用途に向く既定のモード。"], ["maxio", "Max I/O", "多数のクライアントから、並列に大量アクセスする特殊な用途向け。"]] },
      { k: "enc", t: "check", def: true, cl: "保存時の暗号化を有効にする", d: "作成時にだけ決められます。" },
      { k: "h1", t: "h", l: "ネットワーク" },
      { k: "vpc", l: "VPC", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
      { k: "map", l: "マウントターゲット（アベイラビリティーゾーンとサブネット）", t: "azmap", def: {}, d: "マウントターゲットは AZ ごとに作ります。複数の AZ に作ると、1つの AZ が止まっても使えます。", v: (m) => (Object.values(m).filter(Boolean).length < 1 ? "マウントターゲットを1つ以上選んでください。" : "") },
      { k: "sg", l: "セキュリティグループ", t: "sel", req: true, def: "", d: "マウントターゲットに付けるセキュリティグループです。", opts: (v) => [["", "（選択）"], ...sgOpts(v.vpc)] },
    ] }],
    done: (v) => { S.efs.fs.push({ id: "fs-0" + Math.random().toString(16).slice(2, 10), name: v.name.trim(), perf: v.perf, enc: !!v.enc, vpc: v.vpc, mounts: Object.entries(v.map).filter(([, s]) => s).map(([az, subnet]) => ({ az, subnet, sg: v.sg })), r: S.region }); return "ファイルシステムを作成しました"; } },
  "r53-hc": { svc: "r53", page: "r53:hcs", title: "ヘルスチェックを作成", submit: "ヘルスチェックを作成",
    steps: [{ t: "ヘルスチェックの設定", fields: [
      { k: "name", l: "名前", t: "text", req: true, def: "", ph: "例：primary-hc", v: (x) => (S.r53.hcs.some((h) => h.name === x) ? "同じ名前のヘルスチェックがあります。" : "") },
      { k: "proto", l: "プロトコル", t: "radio", def: "HTTP", opts: () => [["HTTP", "HTTP"], ["HTTPS", "HTTPS"], ["TCP", "TCP"]] },
      { k: "ep", l: "IP アドレスまたはドメイン名", t: "text", req: true, def: "", ph: "例：192.0.2.10" },
      { k: "port", l: "ポート", t: "num", req: true, def: "80", v: (x) => (!isInt(x) ? "数字で入れてください。" : "") },
      { k: "path", l: "パス", t: "text", def: "/", show: (v) => v.proto !== "TCP" },
    ] }],
    done: (v) => { S.r53.hcs.push({ id: "hc-" + Math.random().toString(16).slice(2, 10), name: v.name.trim(), proto: v.proto, ep: v.ep.trim(), port: String(v.port).trim(), path: v.path.trim() || "/" }); return "ヘルスチェックを作成しました"; } },
  "r53-record": { svc: "r53", page: "r53:zones", title: "レコードを作成", submit: "レコードを作成",
    steps: [{ t: "レコードの設定", fields: [
      { k: "info", t: "info", html: (v, z) => `ホストゾーン：<b>${esc(z.name)}</b>` },
      { k: "name", l: "レコード名", t: "text", def: "", ph: "例：www", d: "空欄にすると、ドメイン名そのもの（example.com）になります。" },
      { k: "type", l: "レコードタイプ", t: "sel", def: "A", opts: () => [["A", "A：IPv4 アドレス"], ["AAAA", "AAAA：IPv6 アドレス"], ["CNAME", "CNAME：別のドメイン名"]] },
      { k: "value", l: "値", t: "text", req: true, def: "", ph: "例：192.0.2.10",
        v: (x, v, z) => { const full = v.name.trim() ? `${v.name.trim()}.${z.name}` : z.name; return z.recs.some((r) => r.name === full && r.type === v.type && (v.policy === "simple" || r.policy === "simple" || (v.sid && r.sid === v.sid))) ? "同じ名前・同じタイプのレコードがすでにあります。ルーティングポリシーを使うときは、レコード ID を別の名前にします。" : ""; } },
      { k: "policy", l: "ルーティングポリシー", t: "sel", def: "simple", opts: () => [["simple", "シンプルルーティング"], ["weighted", "加重ルーティング"], ["latency", "レイテンシーベースのルーティング"], ["failover", "フェイルオーバー"], ["geo", "地理的ルーティング"]] },
      { k: "fo", l: "フェイルオーバーレコードタイプ", t: "radio", req: true, def: "", show: (v) => v.policy === "failover", opts: () => [["primary", "プライマリ", "通常はこのレコードを返します。"], ["secondary", "セカンダリ", "プライマリが異常のときに返します。"]] },
      { k: "hc", l: "ヘルスチェック ID - オプション", t: "sel", def: "", show: (v) => v.policy !== "simple", opts: () => [["", "ヘルスチェックなし"], ...S.r53.hcs.map((h) => [h.id, `${h.name}（${h.id}）`])] },
      { k: "sid", l: "レコード ID（識別子）", t: "text", req: true, def: "", show: (v) => v.policy !== "simple", ph: "例：tokyo", d: "同じ名前・タイプのレコードを区別する名前です。" },
      { k: "ttl", l: "TTL（秒）", t: "num", req: true, def: "300", v: (x) => (!isInt(x) ? "数字で入れてください。" : "") },
    ] }],
    done: (v, z) => { const full = v.name.trim() ? `${v.name.trim()}.${z.name}` : z.name; z.recs.push({ name: full, type: v.type, value: v.value.trim(), policy: v.policy, fo: v.policy === "failover" ? v.fo : "", hc: v.policy !== "simple" ? v.hc : "", sid: v.policy !== "simple" ? v.sid.trim() : "", ttl: String(v.ttl).trim(), wt: "" }); return "レコードを作成しました"; } },
  "r53-recdel": { svc: "r53", page: "r53:zones", title: "レコードを削除", submit: "削除",
    init: () => ({ del: [] }),
    steps: [{ t: "削除するレコード", fields: [{ k: "del", l: "レコード", t: "multi", req: true, def: [], d: "NS と SOA は削除できません。", opts: (v, z) => z.recs.map((r, i) => [String(i), `${r.name}（${r.type}${r.sid ? `・${r.sid}` : ""}）`, r.value]).filter(([i]) => !["NS", "SOA"].includes(z.recs[+i].type)) }] }],
    done: (v, z) => { z.recs = z.recs.filter((r, i) => !v.del.includes(String(i))); return "レコードを削除しました"; } },
  "cf-create": { svc: "cf", page: "cf:dists", title: "ディストリビューションを作成", submit: "ディストリビューションを作成",
    steps: [{ t: "オリジンと動作", fields: [
      { k: "origin", l: "オリジンドメイン（S3 バケット）", t: "sel", req: true, def: "", opts: () => [["", "（バケットを選択）"], ...S.s3.buckets.map((b) => [b.name, `${b.name}.s3.${b.r}.amazonaws.com`])] },
      { k: "oacm", l: "オリジンアクセス", t: "radio", req: true, def: "", opts: () => [["public", "パブリック", "バケットを公開して、CloudFront から読ませます。"], ["oac", "Origin access control settings（推奨）", "CloudFront だけがバケットを読めるようにします。バケットは公開しません。"]] },
      { k: "viewer", l: "ビューワープロトコルポリシー", t: "radio", def: "allow-all", opts: () => [["allow-all", "HTTP and HTTPS"], ["redirect", "Redirect HTTP to HTTPS"], ["https", "HTTPS only"]] },
      { k: "root", l: "デフォルトルートオブジェクト - オプション", t: "text", def: "", ph: "例：index.html", d: "ルート URL（/）にアクセスしたときに返すファイルです。" },
    ] }],
    done: (v) => { S.cf.dists.push({ id: "E" + hexId(12), domain: `d${Math.random().toString(36).slice(2, 14)}.cloudfront.net`, origin: v.origin, oac: v.oacm, viewer: v.viewer, root: v.root.trim() }); return "ディストリビューションを作成しました（次は、バケットポリシーで許可します）"; } },
  "cf-origin": { svc: "cf", page: "cf:dists", title: "オリジンアクセスを編集", submit: "変更を保存",
    init: (d) => ({ oac: d.oac }),
    steps: [{ t: "オリジンアクセス", fields: [{ k: "oac", l: "オリジンアクセス", t: "radio", def: "public", opts: () => [["public", "パブリック", "バケットを公開して、CloudFront から読ませます。"], ["oac", "Origin access control settings（推奨）", "CloudFront だけがバケットを読めるようにします。バケットポリシーの許可も必要です。"]] }] }],
    done: (v, d) => { d.oac = v.oac; return "オリジンアクセスを更新しました"; } },
  "scp-create": { svc: "orgs", page: "orgs:scps", title: "ポリシーを作成", submit: "ポリシーを作成",
    steps: [{ t: "SCP の詳細", fields: [
      { k: "name", l: "ポリシー名", t: "text", req: true, def: "", ph: "例：deny-other-regions", v: (x) => (S.orgs.scps.some((p) => p.name === x) ? "同じ名前のポリシーがあります。" : "") },
      { k: "desc", l: "説明 - オプション", t: "text", def: "" },
      { k: "h1", t: "h", l: "リージョンの制限（許可するリージョン以外を拒否）" },
      { k: "regions", l: "許可するリージョン", t: "multi", req: true, def: [], d: "ここで選んだリージョン以外での操作を、拒否（Deny）します。", opts: () => [["ap-northeast-1", "アジアパシフィック（東京）", "ap-northeast-1"], ["ap-northeast-3", "アジアパシフィック（大阪）", "ap-northeast-3"], ["us-east-1", "米国東部（バージニア北部）", "us-east-1"], ["eu-west-1", "欧州（アイルランド）", "eu-west-1"]] },
      { k: "glob", t: "check", def: false, cl: "グローバルサービス（IAM・CloudFront・Route 53 など）を、制限の対象から除外する", d: "これらのサービスは、リージョンを限定しない（または米国東部で動く）ため、除外しないと使えなくなることがあります。" },
    ] }],
    done: (v) => { S.orgs.scps.push({ id: "p-" + Math.random().toString(16).slice(2, 10), name: v.name.trim(), type: "custom", desc: v.desc.trim() || "リージョンの制限", regions: v.regions, glob: !!v.glob }); return "ポリシーを作成しました（アタッチするまで、何も制限されません）"; } },
  "ou-scps": { svc: "orgs", page: "orgs:ous", title: "SCP をアタッチ/デタッチ", submit: "変更を保存",
    init: (o) => ({ sel: [...o.scps] }),
    steps: [{ t: "サービスコントロールポリシー", fields: [{ k: "sel", l: "アタッチする SCP", t: "multi", def: [], d: "チェックしたものがアタッチされ、外したものはデタッチされます。", opts: () => S.orgs.scps.map((p) => [p.id, p.name, p.desc]) }] }],
    done: (v, o) => { o.scps = [...v.sel]; return "SCP を更新しました"; } },
  "tg-edit": { svc: "ec2", page: "ec2:tgs", title: "ヘルスチェックを編集", submit: "変更を保存",
    init: (t) => ({ hc: t.hc }),
    steps: [{ t: "ヘルスチェックの設定", fields: [{ k: "hc", l: "ヘルスチェックパス", t: "text", req: true, def: "/", d: "ターゲットがどのパスで成功（200 台）を返すかに合わせます。", v: (x) => (!x.startsWith("/") ? "パスは / から始めます。" : "") }] }],
    done: (v, t) => { t.hc = v.hc.trim(); return "ヘルスチェックを更新しました"; } },
});
FORMS["asg-edit"] = { svc: "ec2", page: "ec2:asgs", as: "asg-create", title: "グループの詳細を編集", submit: "更新",
  init: (a) => ({ des: a.des, min: a.min, max: a.max, pol: a.policy ? "target" : "none", metric: a.policy?.metric || "cpu", target: a.policy?.target || "" }),
  steps: [{ t: "グループサイズとスケーリングを設定", fields: FORMS["asg-create"].steps[3].fields }],
  done: (v, a) => { Object.assign(a, { des: v.des, min: v.min, max: v.max, policy: v.pol === "target" ? { kind: "target", metric: v.metric, target: String(v.target).trim() } : null }); return "Auto Scaling グループを更新しました"; } };

/* ---------- 第2弾（お題31〜42）で足したフォーム ---------- */
const DDB_ACTS = ["dynamodb:GetItem", "dynamodb:Query", "dynamodb:Scan", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:DeleteItem", "dynamodb:*", "s3:GetObject", "s3:PutObject", "*"];
const polGrid = () => ({ k: "st", l: "ステートメント（効果・アクション・リソース）", t: "grid", add: "ステートメントを追加", req: true, blank: () => ({ eff: "Allow", act: "dynamodb:GetItem", res: "" }),
  cols: [
    { k: "eff", l: "効果", t: () => "sel", opts: () => [["Allow", "許可（Allow）"], ["Deny", "拒否（Deny）"]] },
    { k: "act", l: "アクション", t: () => "sel", opts: () => DDB_ACTS.map((a) => [a, a === "*" ? "*（すべての操作）" : a]) },
    { k: "res", l: "リソース", t: () => "sel", opts: () => [["", "（選択）"], ["*", "*（すべてのリソース）"], ...S.ddb.tables.map((t) => [ddbArn(t.name), ddbArn(t.name)]), ...S.s3.buckets.map((b) => [`arn:aws:s3:::${b.name}/*`, `arn:aws:s3:::${b.name}/*`])] },
  ],
  v: (rows) => (rows.some((r) => !r.res) ? "リソースを選んでください。" : "") });
const TRAIL_CFG = [
  { k: "allr", t: "check", def: false, cl: "すべてのリージョンに適用", d: "有効にすると、今後増えるリージョンも含め、すべてのリージョンの操作を1つの証跡で記録します。" },
  { k: "events", l: "管理イベント", t: "sel", def: "write", d: "リソースの作成・変更・削除などの操作（管理イベント）のうち、どれを記録するかです。", opts: () => [["read", "読み取りのみ"], ["write", "書き込みのみ"], ["all", "すべて（読み取り・書き込み）"]] },
  { k: "bucket", l: "保存先の S3 バケット", t: "sel", req: true, def: "", d: "ログの保存先です。バケットへの書き込みを CloudTrail に許すポリシーは、コンソールで作るとき AWS が自動で設定します。", opts: () => [["", "（バケットを選択）"], ...S.s3.buckets.map((b) => [b.name, b.name])] },
  { k: "valid", t: "check", def: false, cl: "ログファイルの検証を有効にする", d: "ダイジェストファイル（ログの署名つき一覧）を作り、保存したログが改ざん・削除されていないか、後から確かめられるようにします。" },
];
Object.assign(FORMS, {
  "secret-create": { svc: "secrets", page: "secrets:list", title: "新しいシークレットを保存する", submit: "保存",
    steps: [
      { t: "シークレットのタイプを選択", fields: [
        { k: "type", l: "シークレットのタイプ", t: "radio", req: true, def: "", opts: () => [["rds", "RDS データベースの認証情報", "RDS のユーザー名とパスワードを、データベースと組にして保管します。自動ローテーションに対応します。"], ["other", "その他のシークレットのタイプ", "この練習では使いません。", true]] },
        { k: "user", l: "ユーザー名", t: "text", req: true, def: "", ph: "例：app_admin", show: (v) => v.type === "rds", v: (x) => (!/^\w+$/.test(x) ? "英数字とアンダースコアで入れてください。" : "") },
        { k: "pwinfo", t: "info", show: (v) => v.type === "rds", html: () => "パスワード：AWS が自動で生成して保管します（この練習では、パスワードを入力する欄はありません）。" },
        { k: "key", l: "暗号化キー", t: "sel", def: "aws/secretsmanager", show: (v) => v.type === "rds", d: "シークレットの暗号化に使う KMS のキーです。", opts: () => [["aws/secretsmanager", "aws/secretsmanager（AWS 管理のキー）"], ...reg(S.kms.keys).map((k) => [k.id, k.alias])] },
        { k: "db", l: "データベース", t: "sel", req: true, def: "", show: (v) => v.type === "rds", d: "この認証情報を使う RDS のデータベースを選びます。ローテーションでは、このデータベースのパスワードが変わります。", opts: () => [["", "（データベースを選択）"], ...reg(S.rds.dbs).map((d) => [d.id, `${d.id}（${d.engine}）`])] },
      ] },
      { t: "シークレットを設定", fields: [
        { k: "name", l: "シークレット名", t: "text", req: true, def: "", ph: "例：prod/orders/db", v: (x) => (!/^[\w/+=.@-]+$/.test(x) ? "英数字と「/_+=.@-」で入れてください。" : S.secrets.items.some((s) => s.name === x) ? "同じ名前のシークレットがあります。" : "") },
        { k: "desc", l: "説明 - オプション", t: "text", def: "" },
      ] },
      { t: "ローテーションを設定 - オプション", fields: [
        { k: "rot", t: "check", def: false, cl: "自動ローテーションを有効にする", d: "パスワードを、決めた間隔で自動的に入れ替えます。アプリは、シークレットを実行時に取りに行くので、入れ替わっても動き続けます。" },
        { k: "days", l: "ローテーションの間隔（日）", t: "num", req: true, def: "", ph: "例：30", show: (v) => !!v.rot, v: (x) => (!isInt(x) || +x < 1 ? "1 以上の整数で入れてください。" : "") },
        { k: "rinfo", t: "info", show: (v) => !!v.rot, html: () => "ローテーション関数：AWS が、RDS 用の関数を自動で作ります。この関数が、データベースと Secrets Manager の両方に届くネットワークが必要です。" },
      ] },
      { t: "確認", fields: [{ k: "sum", t: "info", html: (v) => `${esc(v.name)} ・ RDS データベースの認証情報（${esc(v.db)}・ユーザー ${esc(v.user)}）<br>ローテーション：${v.rot ? `${esc(v.days)} 日ごと` : "なし"}` }] },
    ],
    done: (v) => { S.secrets.items.push({ name: v.name.trim(), type: v.type, user: v.user.trim(), db: v.db, key: v.key, desc: v.desc.trim(), rot: !!v.rot, days: v.rot ? String(v.days).trim() : "", r: S.region }); return "シークレットを保存しました"; } },
  "secret-rot": { svc: "secrets", page: "secrets:list", title: "ローテーションを編集", submit: "保存",
    init: (s) => ({ rot: s.rot, days: s.days }),
    steps: [{ t: "自動ローテーション", fields: [
      { k: "rot", t: "check", def: false, cl: "自動ローテーションを有効にする", d: "パスワードを、決めた間隔で自動的に入れ替えます。" },
      { k: "days", l: "ローテーションの間隔（日）", t: "num", req: true, def: "", ph: "例：30", show: (v) => !!v.rot, v: (x) => (!isInt(x) || +x < 1 ? "1 以上の整数で入れてください。" : "") },
    ] }],
    done: (v, s) => { s.rot = !!v.rot; s.days = v.rot ? String(v.days).trim() : ""; return "ローテーションの設定を保存しました"; } },
  "waf-create": { svc: "waf", page: "waf:acls", title: "Web ACL を作成", submit: "Web ACL を作成",
    steps: [
      { t: "Web ACL の詳細を入力", fields: [
        { k: "name", l: "名前", t: "text", req: true, def: "", ph: "例：web-acl", v: (x) => (!/^[\w-]+$/.test(x) ? "英数字・ハイフン・アンダースコアで入れてください。" : S.waf.acls.some((a) => a.name === x) ? "同じ名前の Web ACL があります。" : "") },
        { k: "scope", l: "リソースタイプ（スコープ）", t: "radio", req: true, def: "", opts: () => [["regional", "リージョン別リソース（ALB・API Gateway など）", "選んだリージョンの ALB や API Gateway REST API に関連付けます。"], ["cloudfront", "Amazon CloudFront ディストリビューション", "グローバル。CloudFront のディストリビューションに関連付けます。"]] },
        { k: "def", l: "デフォルトアクション", t: "radio", req: true, def: "", d: "どのルールにも当たらなかったリクエストを、どう扱うかです。", opts: () => [["allow", "許可（Allow）", "どのルールにも当たらなかったリクエストを通します。"], ["block", "ブロック（Block）", "どのルールにも当たらなかったリクエストも止めます。"]] },
        { k: "assoc", l: "関連付けるリソース", t: "multi", def: [], show: (v) => v.scope === "regional", d: "Web ACL は、リソースに関連付けて初めて効きます。", opts: () => reg(S.ec2.lbs).filter((l) => l.type === "application").map((l) => [l.name, l.name, `${l.scheme === "internet-facing" ? "インターネット向け" : "内部"} ・ ${regName(l.r)}`]) },
      ] },
      { t: "ルールを追加", fields: [
        { k: "groups", l: "マネージドルールグループ", t: "multi", def: [], d: "AWS が最新の攻撃パターンに合わせて更新してくれるルールのまとまりです。", opts: () => [["AWSManagedRulesCommonRuleSet", "AWSManagedRulesCommonRuleSet", "一般的な Web の脅威（よくある攻撃）を防ぐ、基本のルールセット"], ["AWSManagedRulesSQLiRuleSet", "AWSManagedRulesSQLiRuleSet", "SQL インジェクションの攻撃パターンを防ぐ"], ["AWSManagedRulesKnownBadInputsRuleSet", "AWSManagedRulesKnownBadInputsRuleSet", "悪用が知られた入力のパターンを防ぐ"], ["AWSManagedRulesAmazonIpReputationList", "AWSManagedRulesAmazonIpReputationList", "悪意があると知られた IP アドレスからのリクエストを防ぐ"]] },
        { k: "rate", t: "check", def: false, cl: "レートベースのルールを追加する", d: "同じ IP アドレスからのリクエストが、一定時間に多すぎるとき、それを止める（または数える）ルールです。総当たり攻撃や大量アクセスの軽減に使います。" },
        { k: "limit", l: "レート制限（同じ IP から 5 分間に許すリクエスト数）", t: "num", req: true, def: "", ph: "例：1000", show: (v) => !!v.rate, d: "評価する時間の幅は、この練習では 5 分に固定です。", v: (x) => (!isInt(x) || +x < 1 ? "1 以上の整数で入れてください。" : "") },
        { k: "ract", l: "アクション", t: "radio", def: "count", show: (v) => !!v.rate, opts: () => [["count", "カウント", "数えるだけで、止めません。ルールを試すときに使います。"], ["block", "ブロック", "上限を超えたリクエストを止めます。"]] },
      ] },
      { t: "確認", fields: [{ k: "sum", t: "info", html: (v) => `${esc(v.name)} ・ ${v.scope === "regional" ? "リージョン" : "CloudFront"} ・ デフォルト：${v.def === "allow" ? "許可" : "ブロック"}<br>マネージドルール：${esc(v.groups.join(", ") || "なし")}<br>レートベース：${v.rate ? `${esc(v.limit)} / 5 分（${v.ract === "block" ? "ブロック" : "カウント"}）` : "なし"}<br>関連付け：${esc(v.scope === "regional" ? v.assoc.join(", ") || "なし" : "なし")}` }] },
    ],
    done: (v) => { const a = { name: v.name.trim(), scope: v.scope, def: v.def, groups: [...v.groups], rate: v.rate ? { limit: String(v.limit).trim(), action: v.ract } : null, assoc: v.scope === "regional" ? [...v.assoc] : [] }; if (v.scope === "regional") a.r = S.region; S.waf.acls.push(a); return "Web ACL を作成しました"; } },
  "ecache-create": { svc: "ecache", page: "ecache:clusters", title: "キャッシュを作成", submit: "キャッシュを作成",
    steps: [
      { t: "キャッシュの設定", fields: [
        { k: "name", l: "名前", t: "text", req: true, def: "", ph: "例：orders-cache", v: (x) => (!/^[a-z][a-z0-9-]*$/.test(x) ? "小文字の英数字とハイフンで、英字から始めてください。" : S.ecache.clusters.some((c) => c.name === x) ? "同じ名前のキャッシュがあります。" : "") },
        { k: "engine", l: "エンジン", t: "radio", req: true, def: "", opts: () => [["valkey", "Valkey", "Redis 互換のオープンソース。レプリカ・自動フェイルオーバー（Multi-AZ）・永続化が使えます。ポート 6379。"], ["redis", "Redis OSS", "レプリカ・自動フェイルオーバー（Multi-AZ）・永続化が使えます。ポート 6379。"], ["memcached", "Memcached", "単純で速いキャッシュ。レプリカや自動フェイルオーバーはありません。ポート 11211。"]] },
        { k: "node", l: "ノードタイプ", t: "sel", def: "cache.t4g.micro", opts: () => [["cache.t4g.micro", "cache.t4g.micro（小さい・検証向け）"], ["cache.t4g.small", "cache.t4g.small"], ["cache.m7g.large", "cache.m7g.large（本番向け）"]] },
      ] },
      { t: "接続とアベイラビリティー", fields: [
        { k: "vpc", l: "VPC", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
        { k: "subnets", l: "サブネット（サブネットグループ）", t: "multi", req: true, def: [], d: "キャッシュのノードを置くサブネットです。Multi-AZ にするには、2つ以上の AZ のサブネットを選びます。", opts: (v) => S.vpc.subnets.filter((s) => s.vpc === v.vpc).map((s) => [s.id, `${s.az} | ${nm(s)}`, `${s.cidr} ・ ${isPublicSubnet(S, s) ? "パブリック" : "プライベート"}`]),
          v: (x, v) => (v.multiAz && new Set(x.map((id) => subOf(id)?.az)).size < 2 ? "Multi-AZ にするには、2つ以上の AZ のサブネットが必要です。" : "") },
        { k: "sg", l: "セキュリティグループ", t: "sel", req: true, def: "", opts: (v) => [["", "（選択）"], ...sgOpts(v.vpc)] },
        { k: "multiAz", t: "check", def: false, cl: "Multi-AZ（自動フェイルオーバー）を有効にする", d: "プライマリに障害が起きたとき、別の AZ のレプリカが引き継ぎます。Memcached では使えません。" },
      ] },
      { t: "セキュリティ", fields: [
        { k: "encTransit", t: "check", def: false, cl: "転送中の暗号化（TLS）を有効にする", d: "アプリとキャッシュのあいだの通信を暗号化します。" },
        { k: "encRest", t: "check", def: false, cl: "保存時の暗号化を有効にする", d: "キャッシュに保存されたデータを暗号化します。" },
      ] },
    ],
    done: (v) => { S.ecache.clusters.push({ name: v.name.trim(), engine: v.engine, node: v.node, vpc: v.vpc, subnets: [...v.subnets], sg: v.sg, multiAz: v.engine !== "memcached" && !!v.multiAz, encTransit: !!v.encTransit, encRest: !!v.encRest, r: S.region }); return "キャッシュを作成しました"; } },
  "trail-create": { svc: "trail", page: "trail:trails", title: "証跡を作成", submit: "証跡を作成",
    steps: [{ t: "証跡の属性を選択", fields: [
      { k: "name", l: "証跡名", t: "text", req: true, def: "", ph: "例：org-trail", v: (x) => (!/^[\w.-]{3,}$/.test(x) ? "3 文字以上の英数字・「_ . -」で入れてください。" : S.trail.trails.some((t) => t.name === x) ? "同じ名前の証跡があります。" : "") },
      ...TRAIL_CFG,
    ] }],
    done: (v) => { S.trail.trails.push({ name: v.name.trim(), allr: !!v.allr, events: v.events, bucket: v.bucket, valid: !!v.valid, r: S.region }); return "証跡を作成しました"; } },
  "trail-edit": { svc: "trail", page: "trail:trails", as: "trail-create", title: "証跡を編集", submit: "変更を保存",
    init: (t) => ({ allr: t.allr, events: t.events, bucket: t.bucket, valid: t.valid }),
    steps: [{ t: "証跡の設定", fields: TRAIL_CFG }],
    done: (v, t) => { Object.assign(t, { allr: !!v.allr, events: v.events, bucket: v.bucket, valid: !!v.valid }); return "証跡を更新しました"; } },
  "pcx-create": { svc: "vpc", page: "vpc:peerings", title: "ピアリング接続を作成", submit: "ピアリング接続を作成",
    steps: [{ t: "ピアリング接続の設定", fields: [
      { k: "name", l: "名前 - オプション", t: "text", def: "", ph: "例：app-to-db" },
      { k: "req", l: "VPC ID（リクエスタ）", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
      { k: "acc", l: "VPC ID（アクセプタ）", t: "sel", req: true, def: "", d: "同じアカウント・同じリージョンの VPC を選びます。CIDR が重なる VPC とは、ピアリングできません。", opts: () => [["", "（VPC を選択）"], ...vpcOpts()],
        v: (x, v) => { if (x === v.req) return "同じ VPC どうしは選べません。"; const a = vpcOf(x), b = vpcOf(v.req); if (a && b && cidrOverlap(a.cidr, b.cidr)) return `VPC の CIDR が重なっているため（${a.cidr} と ${b.cidr}）、ピアリング接続を作成できません。CIDR が重なる VPC 同士は、ピアリングできません。`; if (S.vpc.peerings.some((p) => (p.req === x && p.acc === v.req) || (p.req === v.req && p.acc === x))) return "この2つの VPC には、すでにピアリング接続があります。"; return ""; } },
    ] }],
    done: (v) => { S.vpc.peerings.push({ id: newId("pcx"), name: v.name.trim(), req: v.req, acc: v.acc, status: "pending-acceptance", r: S.region }); return "ピアリング接続を作成しました（承認するまで、通信できません）"; } },
  "vol-attach": { svc: "ec2", page: "ec2:vols", title: "ボリュームのアタッチ", submit: "ボリュームのアタッチ",
    steps: [{ t: "アタッチ先", fields: [
      { k: "info", t: "info", html: (v, vol) => `ボリューム：<b>${esc(vol.id)}</b>（${esc(vol.az)}・${vol.enc ? "暗号化済み" : "暗号化なし"}）` },
      { k: "inst", l: "インスタンス", t: "sel", req: true, def: "", d: "ボリュームと同じアベイラビリティーゾーンのインスタンスだけ、アタッチできます。", opts: () => [["", "（インスタンスを選択）"], ...reg(S.ec2.instances).map((i) => [i.id, `${i.name || i.id}（${subOf(i.subnet)?.az || "-"}）`])],
        v: (x, v, vol) => { const i = S.ec2.instances.find((y) => y.id === x); if (i && subOf(i.subnet)?.az !== vol.az) return `ボリュームとインスタンスが、別のアベイラビリティーゾーンにあります（ボリューム：${vol.az}、インスタンス：${subOf(i.subnet)?.az || "-"}）。同じ AZ でないとアタッチできません。`; if (S.ec2.vols.some((y) => y !== vol && y.inst === x)) return "このインスタンスには、すでにデータ用のボリュームが付いています（デバイス名が重なります）。先に、そのボリュームをデタッチします。"; return ""; } },
    ] }],
    done: (v, vol) => { vol.inst = v.inst; return "ボリュームをアタッチしました"; } },
  "snap-copy": { svc: "ec2", page: "ec2:snaps", title: "スナップショットのコピー", submit: "スナップショットのコピー",
    steps: [{ t: "コピーの設定", fields: [
      { k: "info", t: "info", html: (v, s) => `コピー元：<b>${esc(s.id)}</b>（${s.enc === undefined ? "暗号化の情報なし" : s.enc ? "暗号化済み" : "暗号化なし"}）` },
      { k: "enc", t: "check", def: false, cl: "暗号化する", d: "暗号化なしのスナップショットも、コピーのときに暗号化できます。暗号化済みのスナップショットのコピーは、必ず暗号化されます。" },
      { k: "kms", l: "KMS キー", t: "sel", def: "aws/ebs", show: (v) => !!v.enc, opts: () => [["aws/ebs", "aws/ebs（AWS 管理のキー）"], ...reg(S.kms.keys).map((k) => [k.id, k.alias])] },
    ] }],
    done: (v, s) => { S.ec2.snaps.push({ id: newId("snap"), desc: `Copied from ${s.id}`, vol: s.vol, volGone: s.volGone, days: 0, enc: !!s.enc || !!v.enc, size: s.size || 100, r: S.region }); return "スナップショットをコピーしました"; } },
  "snap-vol": { svc: "ec2", page: "ec2:snaps", title: "ボリュームを作成", submit: "ボリュームを作成",
    steps: [{ t: "ボリュームの設定", fields: [
      { k: "info", t: "info", html: (v, s) => `スナップショット：<b>${esc(s.id)}</b>（${s.enc === undefined ? "暗号化の情報なし" : s.enc ? "暗号化済み" : "暗号化なし"}）` },
      { k: "name", l: "名前 - オプション", t: "text", def: "", ph: "例：db-1-data-enc" },
      { k: "az", l: "アベイラビリティーゾーン", t: "sel", req: true, def: "", d: "アタッチするインスタンスと、同じ AZ にします。", opts: () => [["", "（AZ を選択）"], ...AZS[S.region].map((a) => [a, a])] },
      { k: "enc", t: "check", def: false, show: (v, s) => true, cl: "暗号化する", d: "暗号化済みのスナップショットから作るボリュームは、自動で暗号化されます。暗号化なしのスナップショットから作るときは、ここで暗号化を選べます。" },
    ] }],
    done: (v, s) => { S.ec2.vols.push({ id: newId("vol"), name: v.name.trim(), size: s.size || 100, az: v.az, enc: !!s.enc || !!v.enc, kms: "", inst: "", lin: s.vol, r: S.region }); return "ボリュームを作成しました"; } },
  "s3-presign": { svc: "s3", page: "s3:buckets", title: "署名付き URL の設定を編集", submit: "保存",
    init: (b) => ({ role: b.presign.role, exp: b.presign.exp }),
    steps: [{ t: "URL の発行", fields: [
      { k: "role", l: "URL を発行するロール", t: "sel", req: true, def: "", d: "署名付き URL は、署名したロールの権限で使われます。", opts: () => [["", "（ロールを選択）"], ...S.iam.roles.map((r) => [r.name, `${r.name}（${r.policies.join(", ") || "ポリシーなし"}）`])] },
      { k: "exp", l: "URL の有効期限（分）", t: "num", req: true, def: "", ph: "例：60", d: "この時間を過ぎると、URL は使えなくなります。", v: (x) => (!isInt(x) || +x < 1 ? "1 以上の整数で入れてください。" : "") },
    ] }],
    done: (v, b) => { b.presign.role = v.role; b.presign.exp = String(v.exp).trim(); return "署名付き URL の設定を保存しました"; } },
  "cpol-create": { svc: "iam", page: "iam:cpols", title: "ポリシーを作成", submit: "ポリシーを作成",
    steps: [{ t: "ポリシーエディタ", fields: [
      { k: "name", l: "ポリシー名", t: "text", req: true, def: "", ph: "例：invoice-table-write", v: (x) => (!/^[\w+=,.@-]+$/.test(x) ? "ポリシー名に使えない文字が入っています。" : S.iam.pols.some((p) => p.name === x) || POLICIES.some((p) => p[0] === x) ? "同じ名前のポリシーがあります。" : "") },
      { k: "desc", l: "説明 - オプション", t: "text", def: "" },
      polGrid(),
    ] }],
    done: (v) => { S.iam.pols.push({ name: v.name.trim(), desc: v.desc.trim(), st: v.st.map((x) => ({ eff: x.eff, act: x.act, res: x.res })) }); return "ポリシーを作成しました"; } },
  "cpol-edit": { svc: "iam", page: "iam:cpols", title: "ポリシーを編集", submit: "変更を保存",
    init: (p) => ({ st: p.st.map((x) => ({ ...x })) }),
    steps: [{ t: "ポリシーエディタ", fields: [{ k: "info", t: "info", html: (v, p) => `ポリシー：<b>${esc(p.name)}</b>。行を足したり消したりして、許可する操作とリソースを決めます。` }, polGrid()] }],
    done: (v, p) => { p.st = v.st.map((x) => ({ eff: x.eff, act: x.act, res: x.res })); return "ポリシーを保存しました"; } },
  "ddb-edit": { svc: "ddb", page: "ddb:tables", title: "テーブルの設定を編集", submit: "変更を保存",
    init: (t) => ({ mode: t.mode, rcu: t.rcu || "5", wcu: t.wcu || "5", pitr: !!t.pitr }),
    steps: [{ t: "容量とバックアップ", fields: [
      { k: "info", t: "info", html: (v, t) => `テーブル：<b>${esc(t.name)}</b>。テーブルを作り直さなくても、設定を変えられます。` },
      { k: "mode", l: "キャパシティーモード", t: "radio", req: true, def: "", opts: () => [["ondemand", "オンデマンド", "読み書きの量に合わせて自動で拡張し、使った分だけ課金。アクセスが予測しにくいときに向きます。"], ["provisioned", "プロビジョンド", "読み書きの容量を事前に決めます。アクセスが安定していて予測できるときに向きます。"]] },
      { k: "rcu", l: "読み取りキャパシティーユニット", t: "num", def: "5", show: (v) => v.mode === "provisioned" },
      { k: "wcu", l: "書き込みキャパシティーユニット", t: "num", def: "5", show: (v) => v.mode === "provisioned" },
      { k: "pitr", t: "check", def: false, cl: "ポイントインタイムリカバリ（PITR）を有効にする", d: "誤った書き込みや削除に備え、過去の任意の時点（直近の一定期間）に、テーブルを復元できます。" },
    ] }],
    done: (v, t) => { t.mode = v.mode; if (v.mode === "provisioned") { t.rcu = String(v.rcu); t.wcu = String(v.wcu); } t.pitr = !!v.pitr; return "テーブルの設定を更新しました"; } },
  "ec2-tags": { svc: "ec2", page: "ec2:instances", title: "タグを管理", submit: "タグを保存",
    steps: [{ t: "タグ", fields: [
      { k: "info", t: "info", html: (v, i) => `インスタンス：<b>${esc(i.name || i.id)}</b>。今のタグ：${esc(Object.entries(i.tags || {}).map(([k, x]) => `${k} = ${x}`).join(", ") || "なし")}` },
      { k: "key", l: "キー", t: "text", req: true, def: "env", ph: "例：env", v: (x) => (!/^[\w.:/=+@-]+$/.test(x) ? "タグのキーに使えない文字が入っています。" : "") },
      { k: "value", l: "値", t: "text", req: true, def: "", ph: "例：dev" },
    ] }],
    done: (v, i) => { i.tags = { ...(i.tags || {}), [v.key.trim()]: v.value.trim() }; return "タグを保存しました"; } },
});

/* ---------- フォームの開閉・入力・検証 ---------- */
const allFields = (form) => form.steps.flatMap((s) => s.fields);
const shown = (f, v) => !f.show || f.show(v);
/* ---------- 第3弾（お題43〜）で足した画面とフォーム ---------- */
const NACL_TYPES = [["HTTPS", "443"], ["HTTP", "80"], ["SSH", "22"], ["RDP", "3389"], ["MYSQL/Aurora", "3306"], ["カスタム TCP", ""], ["すべての TCP", "0-65535"], ["すべてのトラフィック", "すべて"]];
const aclAct = (a) => (a === "allow" ? badge("許可") : badge("拒否", "ng"));
const aclRows = (rules) => [...rules].sort((a, b) => Number(a.n) - Number(b.n)).map((x) => [esc(x.n), esc(x.type), esc(x.port), esc(x.cidr), aclAct(x.act)]).concat([["*", "すべてのトラフィック", "すべて", "0.0.0.0/0", aclAct("deny")]]);
const aclAssoc = (a) => (a.def ? S.vpc.subnets.filter((s) => s.vpc === a.vpc && !S.vpc.nacls.some((x) => !x.def && x.assoc.includes(s.id))) : a.assoc.map(subOf).filter(Boolean));
Object.assign(PAGES, {
  "vpc:nacls": { t: "ネットワーク ACL", rows: () => reg(S.vpc.nacls || []), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["ネットワーク ACL ID", (r) => esc(r.id)], ["関連付け先", (r) => esc(aclAssoc(r).map((x) => x.name || x.id).join(", ") || "-")], ["デフォルト", (r) => (r.def ? "はい" : "いいえ")], ["VPC ID", (r) => esc(nm(vpcOf(r.vpc)))]],
    create: ["ネットワーク ACL を作成", "nacl-create"],
    detail: (r) => kv([["ネットワーク ACL ID", esc(r.id)], ["VPC", esc(nm(vpcOf(r.vpc)))], ["デフォルト", r.def ? "はい（明示的に関連付けていないサブネットに効きます）" : "いいえ"]]) +
      `<h4 class="aw-h4">インバウンドルール（番号の小さい順に評価・最初に一致したルールで決まる）</h4>` + mini(["ルール番号", "タイプ", "ポート範囲", "ソース", "許可/拒否"], aclRows(r.inb)) +
      `<h4 class="aw-h4">アウトバウンドルール</h4>` + mini(["ルール番号", "タイプ", "ポート範囲", "送信先", "許可/拒否"], aclRows(r.outb)) +
      `<h4 class="aw-h4">サブネットの関連付け</h4>` + mini(["サブネット", "IPv4 CIDR"], aclAssoc(r).map((x) => [esc(nm(x)), esc(x.cidr)]), "関連付けたサブネットはありません"),
    dos: () => [{ k: "nacl-inb", l: "インバウンドルールを編集", form: "nacl-inb", pri: true }, { k: "nacl-outb", l: "アウトバウンドルールを編集", form: "nacl-outb" }, { k: "nacl-assoc", l: "サブネットの関連付けを編集", form: "nacl-assoc" }, { k: "delete", l: "ネットワーク ACL を削除", del: true }],
    del: (r) => { if (r.def) return "デフォルトのネットワーク ACL は削除できません。"; if (r.assoc.length) return "サブネットが関連付けられているため削除できません。先に関連付けを外します（外したサブネットには、デフォルトのネットワーク ACL が効きます）。"; S.vpc.nacls = S.vpc.nacls.filter((x) => x !== r); } },
});
const aclGrid = (dir) => ({ k: "rules", l: dir === "in" ? "インバウンドルール" : "アウトバウンドルール", t: "grid", add: "新しいルールを追加", blank: () => ({ n: "", type: "HTTPS", port: "443", cidr: "0.0.0.0/0", act: "allow" }),
  d: "ルールは番号の小さい順に評価され、最初に一致したルールで許可・拒否が決まります。どれにも一致しなければ、最後の「*」で拒否されます。",
  cols: [
    { k: "n", l: "ルール番号", t: () => "text", ph: "例：100" },
    { k: "type", l: "タイプ", t: () => "sel", opts: () => NACL_TYPES.map(([a]) => [a, a]), onset: (row, v) => { row.port = NACL_TYPES.find((x) => x[0] === v)?.[1] ?? ""; } },
    { k: "port", l: "ポート範囲", t: (row) => (row.type === "カスタム TCP" ? "text" : "ro"), ph: "例：1024-65535" },
    { k: "cidr", l: dir === "in" ? "ソース" : "送信先", t: () => "text", ph: "例：0.0.0.0/0" },
    { k: "act", l: "許可/拒否", t: () => "sel", opts: () => [["allow", "許可"], ["deny", "拒否"]] },
  ],
  v: (rows) => { const seen = new Set(); for (const r of rows) { const n = String(r.n).trim(); if (!/^\d+$/.test(n) || +n < 1 || +n > 32766) return `ルール番号「${n || "（空）"}」は 1〜32766 の数字で入れてください。`; if (seen.has(+n)) return `ルール番号 ${n} が重複しています。`; seen.add(+n); if (r.type === "カスタム TCP") { const m = /^(\d+)(?:-(\d+))?$/.exec(String(r.port).trim()); if (!m || +m[1] > 65535 || (m[2] && (+m[2] > 65535 || +m[2] < +m[1]))) return "カスタム TCP のポート範囲を入れてください（例：1024-65535）。"; } if (!parseCidr(r.cidr)) return `CIDR「${r.cidr || "（空）"}」が正しくありません（例：0.0.0.0/0、198.51.100.66/32）。`; } return ""; } });
const toAcl = (r) => aclRule(String(r.n).trim(), r.type, String(r.port).trim(), String(r.cidr).trim(), r.act);
Object.assign(FORMS, {
  "nacl-create": { svc: "vpc", page: "vpc:nacls", title: "ネットワーク ACL を作成", submit: "ネットワーク ACL を作成",
    steps: [{ t: "ネットワーク ACL の設定", fields: [
      { k: "name", l: "名前 - オプション", t: "text", def: "", ph: "例：public-nacl" },
      { k: "vpc", l: "VPC", t: "sel", req: true, def: "", opts: () => [["", "（VPC を選択）"], ...vpcOpts()] },
      { k: "note", t: "info", html: () => "新しく作ったネットワーク ACL は、ルールを足すまで、インバウンドもアウトバウンドもすべて拒否します（デフォルトの ACL はすべて許可）。" },
    ] }],
    done: (v) => { S.vpc.nacls.push({ id: newId("acl"), name: v.name.trim(), vpc: v.vpc, def: false, inb: [], outb: [], assoc: [], r: S.region }); return "ネットワーク ACL を作成しました"; } },
  "nacl-inb": { svc: "vpc", page: "vpc:nacls", title: "インバウンドルールを編集", submit: "変更を保存",
    init: (a) => ({ rules: a.inb.map((r) => ({ ...r })) }),
    steps: [{ t: "インバウンドルール", fields: [aclGrid("in")] }],
    done: (v, a) => { a.inb = v.rules.map(toAcl); return "インバウンドルールを保存しました"; } },
  "nacl-outb": { svc: "vpc", page: "vpc:nacls", title: "アウトバウンドルールを編集", submit: "変更を保存",
    init: (a) => ({ rules: a.outb.map((r) => ({ ...r })) }),
    steps: [{ t: "アウトバウンドルール", fields: [aclGrid("out")] }],
    done: (v, a) => { a.outb = v.rules.map(toAcl); return "アウトバウンドルールを保存しました"; } },
  "nacl-assoc": { svc: "vpc", page: "vpc:nacls", title: "サブネットの関連付けを編集", submit: "変更を保存",
    init: (a) => ({ assoc: a.def ? aclAssoc(a).map((x) => x.id) : [...a.assoc] }),
    steps: [{ t: "使用可能なサブネット", fields: [{ k: "assoc", l: "関連付けるサブネット", t: "multi", def: [], d: "1つのサブネットには、ネットワーク ACL が1つだけ関連付きます。ほかの ACL に付いていたサブネットは、こちらに付け替わります。外したサブネットには、デフォルトの ACL が効きます。", opts: (v, a) => S.vpc.subnets.filter((x) => x.vpc === a.vpc).map((x) => [x.id, `${nm(x)} ・ ${x.cidr}`, `現在のネットワーク ACL：${naclOf(S, x)?.id || "-"}${naclOf(S, x)?.def ? "（デフォルト）" : ""}`]) }] }],
    done: (v, a) => { S.vpc.nacls.forEach((x) => { if (x !== a) x.assoc = x.assoc.filter((id) => !v.assoc.includes(id)); }); a.assoc = a.def ? [] : [...v.assoc]; return "サブネットの関連付けを保存しました"; } },
  "vpce-rtbs": { svc: "vpc", page: "vpc:endpoints", title: "ルートテーブルの管理", submit: "ルートテーブルを変更",
    init: (e) => ({ rtbs: [...e.rtbs] }),
    steps: [{ t: "ルートテーブル", fields: [{ k: "rtbs", l: "ルートテーブル", t: "multi", def: [], d: "チェックしたルートテーブルに、このサービス向けの経路が入ります。外したルートテーブルからは、経路が消えます。", opts: (v, e) => S.vpc.rtbs.filter((t) => t.vpc === e.vpc).map((t) => [t.id, `${t.id}（${t.name || "メイン"}）`, t.main ? "メインルートテーブル" : `関連付け：${t.assoc.map((a) => subOf(a)?.name || a).join(", ") || "なし"}`]) }] }],
    done: (v, e) => { S.vpc.rtbs.filter((t) => t.vpc === e.vpc).forEach((t) => { t.routes = t.routes.filter((x) => x.target !== e.id); if (v.rtbs.includes(t.id)) t.routes.push({ dest: e.svcName, target: e.id }); }); e.rtbs = [...v.rtbs]; return "ルートテーブルを変更しました"; } },
  "kms-users": { svc: "kms", page: "kms:keys", title: "キーユーザーを編集（キーポリシー）", submit: "変更を保存",
    init: (k) => ({ users: [...k.users] }),
    steps: [{ t: "キーユーザー", fields: [{ k: "users", l: "このアカウントのキーユーザー", t: "multi", def: [], d: "チェックしたロールは、キーポリシーにより、このキーで暗号化・復号（kms:Encrypt・kms:Decrypt など）ができます。", opts: () => S.iam.roles.map((r) => [r.name, r.name, r.desc]) }] }],
    done: (v, k) => { k.users = [...v.users]; return "キーポリシーを更新しました"; } },
});
{
  const wrap3 = (k, f) => { const d = PAGES[k].detail; PAGES[k].detail = (r) => d(r) + f(r); };
  wrap3("vpc:subnets", (r) => { const a = naclOf(S, r); return a ? kv([["ネットワーク ACL", `${esc(nm(a))}${a.def ? "（デフォルト）" : ""}`]]) : ""; });
  wrap3("ec2:instances", (r) => (r.reads ? `<h4 class="aw-h4">アプリのログ（直近・S3 から ${esc(r.obj || "")} を読む処理）</h4><pre class="aw-pre">${esc(kmsReadLog(S, r))}</pre>` : ""));
  const epDos = PAGES["vpc:endpoints"].dos; PAGES["vpc:endpoints"].dos = (r) => [...(r.kind === "gateway" ? [{ k: "vpce-rtbs", l: "ルートテーブルの管理", form: "vpce-rtbs", pri: true }] : []), ...epDos(r)];
  wrap3("r53:zones", (r) => { const names = [...new Set(r.recs.filter((x) => x.policy === "failover").map((x) => x.name))]; if (!names.length) return ""; return `<h4 class="aw-h4">（練習用）DNS の応答テスト${(S.r53.down || []).length ? `・障害中のサーバー：${esc(S.r53.down.join(", "))}` : ""}</h4>` + mini(["問い合わせる名前", "返る値", "理由"], names.map((n) => { const a = dnsAnswer(S, r, n); return [esc(n), a ? `<b>${esc(a.rec.value)}</b>（${a.rec.fo === "secondary" ? "セカンダリ" : "プライマリ"}）` : "-", esc(a?.why || "")]; })); });
  wrap3("sns:topics", (r) => { const d = snsDelivery(S, r); if (!d.some((x) => x.s.proto === "sqs")) return ""; return `<h4 class="aw-h4">（練習用）テスト発行の結果</h4>` + mini(["宛先", "結果", "理由"], d.map((x) => [esc(x.q?.name || x.s.ep), x.ok ? badge("届いた") : badge("届かない", "ng"), esc(x.why)])); });
  const kDos = PAGES["kms:keys"].dos; PAGES["kms:keys"].dos = (r) => [{ k: "kms-users", l: "キーユーザーを編集", form: "kms-users" }, ...kDos(r)];
  const sDel = PAGES["vpc:subnets"].del; PAGES["vpc:subnets"].del = (r) => { const e = sDel(r); if (!e) S.vpc.nacls.forEach((a) => (a.assoc = a.assoc.filter((x) => x !== r.id))); return e; };
  const vDel = PAGES["vpc:vpcs"].del; PAGES["vpc:vpcs"].del = (r) => { const e = vDel(r); if (!e) S.vpc.nacls = S.vpc.nacls.filter((a) => a.vpc !== r.id); return e; };
}

/* ---------- RDS Proxy ---------- */
Object.assign(PAGES, {
  "rds:proxies": { t: "プロキシ", rows: () => reg(S.rds.proxies || []), id: (r) => r.name,
    cols: [["プロキシ識別子", (r) => `<b>${esc(r.name)}</b>`], ["エンジンファミリー", (r) => esc(r.family)], ["ターゲット", (r) => esc(r.db)], ["状態", () => badge("利用可能")]],
    create: ["プロキシを作成", "rds-proxy"],
    detail: (r) => kv([["プロキシのエンドポイント", `${esc(r.name)}.proxy-c1abc2def3.${esc(r.r)}.rds.amazonaws.com`], ["ターゲット", esc(r.db)], ["シークレット", esc(r.secret)], ["IAM ロール", esc(r.role)], ["サブネット", esc(r.subnets.map((x) => nm(subOf(x))).join(", "))], ["セキュリティグループ", esc(nm(S.vpc.sgs.find((g) => g.id === r.sg)))], ["接続プールの最大接続数", `DB の上限の ${esc(r.maxPct)}%`]]),
    dos: () => [{ k: "delete", l: "削除", del: true }],
    del: (r) => { if (S.lambda.fns.some((f) => f.dbHost === r.name)) return "このプロキシを使っている関数があります。先に関数の接続先を変えます。"; S.rds.proxies = S.rds.proxies.filter((x) => x !== r); } },
});
Object.assign(FORMS, {
  "rds-proxy": { svc: "rds", page: "rds:proxies", title: "プロキシを作成", submit: "プロキシを作成",
    steps: [
      { t: "プロキシの設定", fields: [
        { k: "family", l: "エンジンファミリー", t: "radio", req: true, def: "", opts: () => [["MySQL", "MariaDB と MySQL"], ["PostgreSQL", "PostgreSQL"]] },
        { k: "name", l: "プロキシ識別子", t: "text", req: true, def: "", ph: "例：orders-proxy", v: (x) => (!/^[a-z][a-z0-9-]*$/.test(x) ? "英小文字で始まる、英小文字・数字・ハイフンで入れてください。" : (S.rds.proxies || []).some((p) => p.name === x) ? "同じ名前のプロキシがあります。" : "") },
        { k: "db", l: "データベース（ターゲット）", t: "sel", req: true, def: "", opts: () => [["", "（選択）"], ...reg(S.rds.dbs).filter((d) => !d.replicaOf).map((d) => [d.id, `${d.id}（${d.engine}）`])], v: (x, v) => { const d = S.rds.dbs.find((y) => y.id === x); return d && v.family && d.engine !== v.family ? "エンジンファミリーと、データベースのエンジンが合っていません。" : ""; } },
        { k: "maxPct", l: "接続プールの最大接続数（DB の上限に対する %）", t: "text", def: "100", d: "DB の接続のうち、プロキシが使ってよい割合です。" },
      ] },
      { t: "認証と接続", fields: [
        { k: "secret", l: "Secrets Manager のシークレット", t: "sel", req: true, def: "", opts: () => [["", "（選択）"], ...reg(S.secrets.items).map((x) => [x.name, x.name])] },
        { k: "role", l: "IAM ロール", t: "sel", req: true, def: "", d: "プロキシが、シークレットを読むときに使うロールです。", opts: () => [["", "（選択）"], ...S.iam.roles.map((r) => [r.name, `${r.name}${r.trust.kind === "service" ? `（${r.trust.svc}）` : ""}`])] },
        { k: "subnets", l: "サブネット", t: "multi", req: true, def: [], d: "2つ以上の AZ のサブネットを選びます。", opts: (v) => { const d = S.rds.dbs.find((y) => y.id === v.db); return S.vpc.subnets.filter((x) => !d || x.vpc === d.vpc).map((x) => [x.id, `${x.az} | ${nm(x)}`, x.cidr]); } },
        { k: "sg", l: "VPC セキュリティグループ", t: "sel", req: true, def: "", opts: (v) => { const d = S.rds.dbs.find((y) => y.id === v.db); return [["", "（選択）"], ...S.vpc.sgs.filter((g) => !d || g.vpc === d.vpc).map((g) => [g.id, `${g.id}（${g.name}）`])]; } },
      ] },
    ],
    done: (v) => { S.rds.proxies.push({ name: v.name.trim(), family: v.family, db: v.db, maxPct: String(v.maxPct).trim() || "100", secret: v.secret, role: v.role, subnets: v.subnets, sg: v.sg, r: S.region }); return "プロキシを作成しました"; } },
  "fn-db": { svc: "lambda", page: "lambda:fns", title: "データベースの接続先を変更", submit: "保存",
    init: (f) => ({ host: f.dbHost || "" }),
    steps: [{ t: "接続先（環境変数 DB_HOST）", fields: [{ k: "host", l: "接続先のエンドポイント", t: "sel", req: true, def: "", opts: () => [["", "（選択）"], ...reg(S.rds.dbs).map((d) => [d.id, `${d.id}.c1abc2def3…（データベース）`]), ...reg(S.rds.proxies || []).map((p) => [p.name, `${p.name}.proxy-c1abc2def3…（RDS Proxy）`])] }] }],
    done: (v, f) => { f.dbHost = v.host; return "接続先を保存しました"; } },
});
{
  const w4 = (k, f) => { const d = PAGES[k].detail; PAGES[k].detail = (r) => d(r) + f(r); };
  w4("lambda:fns", (r) => { if (!r.dbHost) return ""; const c = dbConnect(S, r); return kv([["DB_HOST", esc(r.dbHost)]]) + `<h4 class="aw-h4">（練習用）ピーク時の接続テスト（同時実行 ${esc(r.peak)}）</h4>` + mini(["経路", "DB への接続", "結果", "理由"], [[c.via === "proxy" ? "関数 → RDS Proxy → DB" : "関数 → DB（直接）", `${c.conns} / 上限 ${c.max}`, c.ok ? badge("成功") : badge("失敗", "ng"), esc(c.why)]]); });
  const fDos = PAGES["lambda:fns"].dos; PAGES["lambda:fns"].dos = (r) => [...(r.dbHost ? [{ k: "fn-db", l: "データベースの接続先を変更", form: "fn-db" }] : []), ...fDos(r)];
}

/* ---------- S3 のバージョン ---------- */
{
  const verLab = (o, v) => `${o.key}｜${v.dm ? "削除マーカー" : v.date}｜${v.id}${o.vers[0] === v ? "（最新）" : ""}`;
  const allVers = (b, f = () => true) => (b.objs || []).flatMap((o) => o.vers.filter((v) => f(o, v)).map((v) => [`${o.key}::${v.id}`, verLab(o, v)]));
  const find = (b, val) => { const [key, id] = String(val).split("::"); const o = (b.objs || []).find((x) => x.key === key); return { o, v: o?.vers.find((x) => x.id === id) }; };
  const SITE = { good: "価格は正しく表示されています", empty: "価格が全部 0 円になっています（中身が空）", old: "おとといの価格が表示されています（きのうの改定が反映されていない）" };
  Object.assign(FORMS, {
    "s3-restore": { svc: "s3", page: "s3:buckets", title: "以前のバージョンを復元", submit: "コピーして最新にする",
      steps: [{ t: "復元するバージョン", fields: [{ k: "info", t: "info", html: () => "選んだバージョンを同じキーにコピーし、新しい最新のバージョンにします。今の最新は「以前のバージョン」として残ります。" }, { k: "ver", l: "バージョン", t: "sel", req: true, def: "", opts: (v, b) => [["", "（選択）"], ...allVers(b, (o, x) => !x.dm && o.vers[0] !== x)] }] }],
      done: (v, b) => { const { o, v: x } = find(b, v.ver); if (!o || !x) return "バージョンが見つかりません"; o.vers.unshift({ ...x, id: newId("ver").replace("ver-", "r"), date: "12/23 いま" }); return `${o.key} を ${x.date} の内容で復元しました`; } },
    "s3-verdel": { svc: "s3", page: "s3:buckets", title: "バージョンを削除", submit: "完全に削除",
      steps: [{ t: "削除するバージョン", fields: [{ k: "info", t: "info", warn: true, html: () => "バージョンを指定した削除は、取り消せない完全な削除です（削除マーカーを消すと、1つ前のバージョンが最新に戻ります）。" }, { k: "ver", l: "バージョン", t: "sel", req: true, def: "", opts: (v, b) => [["", "（選択）"], ...allVers(b)] }] }],
      done: (v, b) => { const { o, v: x } = find(b, v.ver); if (!o || !x) return "バージョンが見つかりません"; o.vers = o.vers.filter((y) => y !== x); if (!o.vers.length) b.objs = b.objs.filter((y) => y !== o); return x.dm ? `${o.key} の削除マーカーを削除しました` : `${o.key} のバージョン ${x.id} を完全に削除しました`; } },
  });
  const d = PAGES["s3:buckets"].detail; PAGES["s3:buckets"].detail = (r) => d(r) + (r.objs ? `<h4 class="aw-h4">オブジェクト（バージョンを表示）</h4>` + mini(["キー", "バージョン ID", "最終更新", "サイズ", "種類"], r.objs.flatMap((o) => o.vers.map((v, i) => [i === 0 ? `<b>${esc(o.key)}</b>` : "", esc(v.id), esc(v.dm ? v.date : v.date), esc(v.size), v.dm ? badge("削除マーカー", "warn") : i === 0 ? badge("最新") : "以前のバージョン"]))) + `<h4 class="aw-h4">（練習用）サイトの表示</h4>` + kv([["価格表 prices.csv", s3Cur(r, "prices.csv") ? esc(SITE[s3Cur(r, "prices.csv").tag] || "") : "読み込めません（ファイルがありません）"], ["設定 config.json", s3Cur(r, "config.json") ? "読み込めています" : "読み込めません（404 Not Found）"]]) : "");
  const dd = PAGES["s3:buckets"].dos; PAGES["s3:buckets"].dos = (r) => [...(r.objs ? [{ k: "s3-restore", l: "以前のバージョンを復元", form: "s3-restore", pri: true }, { k: "s3-verdel", l: "バージョンを削除", form: "s3-verdel" }] : []), ...dd(r)];
}

/* ---------- Transit Gateway ---------- */
Object.assign(PAGES, {
  "vpc:tgws": { t: "Transit Gateway", rows: () => reg(S.vpc.tgws || []), id: (r) => r.id,
    cols: [["Name", (r) => `<b>${esc(r.name || "-")}</b>`], ["Transit Gateway ID", (r) => esc(r.id)], ["状態", () => badge("Available")], ["アタッチメント", (r) => `${S.vpc.tgwAtts.filter((a) => a.tgw === r.id).length} 件`]],
    create: ["Transit Gateway を作成", "tgw-create"],
    detail: (r) => { const atts = S.vpc.tgwAtts.filter((a) => a.tgw === r.id); const subs = atts.map((a) => subOf(a.subnets[0])).filter(Boolean);
      const pairs = []; for (let i = 0; i < subs.length; i++) for (let j = i + 1; j < subs.length; j++) pairs.push([subs[i], subs[j]]);
      return kv([["Transit Gateway ID", esc(r.id)], ["説明", esc(r.desc)], ["デフォルトルートテーブルとの関連付け・伝播", "有効（アタッチした VPC の CIDR は、Transit Gateway のルートテーブルに自動で入ります）"]]) +
        `<h4 class="aw-h4">アタッチメント</h4>` + mini(["アタッチメント ID", "VPC", "サブネット"], atts.map((a) => [esc(a.id), esc(nm(vpcOf(a.vpc))), esc(a.subnets.map((x) => subOf(x)?.name || x).join(", "))])) +
        (pairs.length ? `<h4 class="aw-h4">（練習用）VPC 間の到達テスト（各 VPC の最初のアタッチメントのサブネットどうし）</h4>` + mini(["2つのサブネット", "行き", "帰り"], pairs.map(([a, b]) => { const x = vpcReach(S, a, b); const lab = (h) => (h.ok ? badge(`届く（${h.via}）`) : badge("届かない", "ng") + ` ${esc(h.why)}`); return [`${esc(a.name)} ⇄ ${esc(b.name)}`, lab(x.f), lab(x.k)]; })) : ""); },
    dos: () => [{ k: "delete", l: "Transit Gateway を削除", del: true }],
    del: (r) => { if (S.vpc.tgwAtts.some((a) => a.tgw === r.id)) return "アタッチメントがあるため削除できません。先にアタッチメントを削除します。"; S.vpc.tgws = S.vpc.tgws.filter((x) => x !== r); } },
  "vpc:tgwatts": { t: "Transit Gateway アタッチメント", rows: () => reg(S.vpc.tgwAtts || []), id: (r) => r.id,
    cols: [["アタッチメント ID", (r) => `<b>${esc(r.id)}</b>`], ["Transit Gateway", (r) => esc((S.vpc.tgws || []).find((g) => g.id === r.tgw)?.name || r.tgw)], ["リソースタイプ", () => "VPC"], ["VPC", (r) => esc(nm(vpcOf(r.vpc)))], ["状態", () => badge("Available")]],
    create: ["Transit Gateway アタッチメントを作成", "tgwatt-create"],
    detail: (r) => kv([["アタッチメント ID", esc(r.id)], ["Transit Gateway", esc(r.tgw)], ["VPC", esc(nm(vpcOf(r.vpc)))], ["サブネット", esc(r.subnets.map((x) => nm(subOf(x))).join(", "))]]),
    dos: () => [{ k: "delete", l: "アタッチメントを削除", del: true }],
    del: (r) => { S.vpc.tgwAtts = S.vpc.tgwAtts.filter((x) => x !== r); } },
});
Object.assign(FORMS, {
  "tgw-create": { svc: "vpc", page: "vpc:tgws", title: "Transit Gateway を作成", submit: "Transit Gateway を作成",
    steps: [{ t: "詳細", fields: [
      { k: "name", l: "名前タグ", t: "text", def: "", ph: "例：hub-tgw" },
      { k: "desc", l: "説明", t: "text", def: "", ph: "例：社内 VPC のハブ" },
      { k: "note", t: "info", html: () => "デフォルトルートテーブルへの関連付けと伝播は「有効」のままにします。アタッチした VPC どうしが、Transit Gateway の中で経路を自動で知るようになります。" },
    ] }],
    done: (v) => { S.vpc.tgws.push({ id: newId("tgw"), name: v.name.trim(), desc: v.desc.trim(), r: S.region }); return "Transit Gateway を作成しました"; } },
  "tgwatt-create": { svc: "vpc", page: "vpc:tgwatts", title: "Transit Gateway アタッチメントを作成", submit: "Transit Gateway アタッチメントを作成",
    steps: [{ t: "詳細", fields: [
      { k: "tgw", l: "Transit Gateway ID", t: "sel", req: true, def: "", opts: () => [["", "（選択）"], ...reg(S.vpc.tgws).map((g) => [g.id, `${g.id}${g.name ? `（${g.name}）` : ""}`])] },
      { k: "type", l: "アタッチメントタイプ", t: "radio", def: "vpc", opts: () => [["vpc", "VPC"], ["vpn", "VPN（この練習では使いません）"], ["peering", "ピアリング接続（別リージョンの Transit Gateway）"]] },
      { k: "vpc", l: "VPC ID", t: "sel", req: true, def: "", show: (v) => v.type === "vpc", opts: () => [["", "（VPC を選択）"], ...vpcOpts()], v: (x, v) => (S.vpc.tgwAtts.some((a) => a.tgw === v.tgw && a.vpc === x) ? "この VPC は、すでにこの Transit Gateway にアタッチされています。" : "") },
      { k: "subnets", l: "サブネット ID", t: "multi", req: true, def: [], show: (v) => v.type === "vpc", d: "AZ ごとに1つのサブネットを選びます。選んだ AZ のサブネットから Transit Gateway に届きます。", opts: (v) => S.vpc.subnets.filter((x) => x.vpc === v.vpc).map((x) => [x.id, `${x.az} | ${nm(x)}`, x.cidr]) },
    ] }],
    done: (v) => { if (v.type !== "vpc") return "この練習では VPC アタッチメントだけを扱います。"; S.vpc.tgwAtts.push({ id: newId("tgw-attach"), tgw: v.tgw, vpc: v.vpc, subnets: v.subnets, r: S.region }); return "アタッチメントを作成しました"; } },
});

function openForm(id, ctx = null) {
  const form = FORMS[id]; const vals = {};
  for (const f of allFields(form)) if (f.k && f.t !== "h" && f.t !== "info") vals[f.k] = typeof f.def === "function" ? f.def(ctx) : structuredClone(f.def ?? "");
  Object.assign(vals, form.init ? form.init(ctx) : {});
  if (!ctx) Object.assign(vals, structuredClone(task.defaults?.[id] || {}));
  F = { id, form, ctx, step: 0, vals, errs: {}, mq: {}, touched: {} };
  nav = { svc: form.svc, page: form.page.split(":")[1] }; sideOpen = false; svcOpen = false; render(); scrollTop();
}
function validateStep(i) {
  const { form, vals, ctx } = F, errs = {};
  for (const f of form.steps[i].fields) {
    if (!f.k || f.t === "h" || f.t === "info" || !shown(f, vals)) continue;
    const x = vals[f.k];
    const empty = Array.isArray(x) ? x.length === 0 : f.t === "azmap" ? false : f.t === "check" ? false : String(x ?? "").trim() === "";
    if (f.req && empty) { errs[f.k] = f.t === "grid" ? `${f.l}を1行以上追加してください。` : f.t === "radio" || f.t === "sel" || f.t === "multi" || f.t === "eip" ? `${f.l}を選んでください。` : `${f.l}を入力してください。`; continue; }
    const m = f.v && !empty ? f.v(typeof x === "string" ? x.trim() : x, vals, ctx) : f.v && f.t === "azmap" ? f.v(x, vals, ctx) : "";
    if (m) errs[f.k] = m;
  }
  F.errs = errs; return Object.keys(errs).length === 0;
}
function submitForm() {
  for (let i = 0; i < F.form.steps.length; i++) if (!validateStep(i)) { F.step = i; render(); focusErr(); return; }
  const msg = F.form.done(F.vals, F.ctx); const page = F.form.page;
  const kept = F.ctx ? PAGES[page].id(F.ctx) : null;
  F = null; persist(); nav.page = page.split(":")[1]; sel = kept; render(); scrollTop(); toast(msg); updateCoach();
}
function focusErr() { const el = root.querySelector(".aw-f.err input, .aw-f.err select, .aw-f.err textarea, .aw-f.err"); if (el) { el.scrollIntoView({ block: "center" }); el.focus?.(); } }

/* ---------- フォームの描画 ---------- */
const optsOf = (f, v, ctx) => (f.opts ? f.opts(v, ctx) : []);
function fieldHTML(f) {
  const { vals: v, ctx, errs } = F; if (!shown(f, v)) return "";
  if (f.t === "h") return `<h3 class="aw-sh">${esc(f.l)}</h3>`;
  if (f.t === "info") return `<div class="aw-info ${f.warn ? "warn" : ""}" data-f="${f.k}">${f.html(v, ctx)}</div>`;
  const id = `awf-${f.k}`, err = errs[f.k], val = v[f.k];
  const lab = f.l ? `<label class="aw-lab" for="${id}">${esc(f.l)}${f.req ? "" : ""}</label>` : "";
  const d = f.d ? `<p class="aw-desc" id="${id}-d">${esc(f.d)}</p>` : "";
  const desc = [f.d ? `${id}-d` : "", err ? `${id}-e` : ""].filter(Boolean).join(" ");
  const aria = `${desc ? `aria-describedby="${desc}"` : ""} ${err ? 'aria-invalid="true"' : ""}`;
  let c = "";
  if (f.t === "text" || f.t === "num") c = `<input id="${id}" class="aw-in" data-v="${f.k}" ${f.t === "num" ? 'inputmode="decimal"' : ""} value="${esc(val)}" placeholder="${esc(f.ph || "")}" ${aria} autocomplete="off">`;
  else if (f.t === "area") c = `<textarea id="${id}" class="aw-in ${f.mono ? "mono" : ""}" data-v="${f.k}" rows="${f.rows || 3}" placeholder="${esc(f.ph || "")}" ${aria}>${esc(val)}</textarea>`;
  else if (f.t === "sel") c = `<select id="${id}" class="aw-in" data-v="${f.k}" ${aria}>${optsOf(f, v, ctx).map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(val) ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
  else if (f.t === "radio") c = `<div class="aw-tiles" role="radiogroup" aria-label="${esc(f.l)}" ${aria}>${optsOf(f, v, ctx).map(([a, b, ds, off]) => `<label class="aw-tile ${a === val ? "on" : ""} ${off ? "off" : ""}"><input type="radio" name="${id}" data-v="${f.k}" value="${esc(a)}" ${a === val ? "checked" : ""} ${off ? "disabled" : ""}><span><b>${esc(b)}</b>${ds ? `<small>${esc(ds)}</small>` : ""}</span></label>`).join("")}</div>`;
  else if (f.t === "check") c = `<label class="aw-chk"><input type="checkbox" id="${id}" data-v="${f.k}" ${val ? "checked" : ""} ${aria}><span>${esc(f.cl)}</span></label>`;
  else if (f.t === "multi") { const qv = F.mq[f.k] || ""; const os = optsOf(f, v, ctx).filter(([a, b]) => !qv || b.toLowerCase().includes(qv.toLowerCase()));
    c = `${f.search ? `<div class="aw-srch">${ico(IC.search, 14)}<input class="aw-in" data-mq="${f.k}" value="${esc(qv)}" placeholder="キーワードで絞り込む" aria-label="${esc(f.l)}を絞り込む"></div>` : ""}<div class="aw-mlist" role="group" aria-label="${esc(f.l)}">${os.map(([a, b, ds]) => `<label class="aw-mi ${val.includes(a) ? "on" : ""}"><input type="checkbox" data-m="${f.k}" value="${esc(a)}" ${val.includes(a) ? "checked" : ""}><span><b>${esc(b)}</b>${ds ? `<small>${esc(ds)}</small>` : ""}</span></label>`).join("") || `<p class="aw-empty">選べる項目がありません${f.k === "subnets" || f.k === "assoc" ? "（先に VPC を選びます）" : ""}。</p>`}</div><p class="aw-desc">${val.length} 件を選択中</p>`; }
  else if (f.t === "eip") { const own = reg(S.vpc.eips).filter((e) => !S.vpc.nats.some((n) => n.eip === e.id));
    c = `<div class="aw-row2"><select id="${id}" class="aw-in" data-v="${f.k}" ${aria}><option value="">（Elastic IP を選択）</option>${own.map((e) => `<option value="${e.id}" ${e.id === val ? "selected" : ""}>${e.id}（${e.ip}）</option>`).join("")}</select><button type="button" class="aw-btn" data-eipalloc="${f.k}">Elastic IP を割り当て</button></div>`; }
  else if (f.t === "azmap") { const azs = AZS[S.region];
    c = `<div class="aw-az">${azs.map((az) => { const subs = S.vpc.subnets.filter((s) => s.vpc === v.vpc && s.az === az); const on = az in val; return `<div class="aw-azr ${on ? "on" : ""}"><label class="aw-chk"><input type="checkbox" data-azc="${az}" ${on ? "checked" : ""} ${!subs.length ? "disabled" : ""}><span>${az}</span></label>${on ? `<select class="aw-in" data-azs="${az}" aria-label="${az} のサブネット"><option value="">（サブネットを選択）</option>${subs.map((s) => `<option value="${s.id}" ${val[az] === s.id ? "selected" : ""}>${esc(nm(s))} ・ ${s.cidr}</option>`).join("")}</select>` : `<span class="aw-desc">${subs.length ? "" : v.vpc ? "このAZにサブネットがありません" : "先に VPC を選びます"}</span>`}</div>`; }).join("")}</div>`; }
  else if (f.t === "grid") c = gridHTML(f);
  return `<div class="aw-f ${err ? "err" : ""}" data-f="${f.k}">${lab}${d}${c}${err ? `<p class="aw-err" id="${id}-e" role="alert">${ico(IC.ng, 14)}${esc(err)}</p>` : ""}</div>`;
}
function gridHTML(f) {
  const { vals: v, ctx } = F, rows = v[f.k];
  const cell = (c, row, i) => { const t = c.t(row), key = `${f.k}|${i}|${c.k}`, lab = `${c.l}（${i + 1}行目）`;
    if (t === "ro" || (f.fixed && f.fixed(row))) return `<span class="aw-ro">${esc(c.ro ? c.ro(row) : row[c.k])}</span>`;
    if (t === "sel") return `<select class="aw-in" data-g="${key}" aria-label="${esc(lab)}">${c.opts(row, v, ctx).map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(row[c.k]) ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
    return `<input class="aw-in" data-g="${key}" value="${esc(row[c.k])}" placeholder="${esc(c.ph || "")}" aria-label="${esc(lab)}">`; };
  return `<div class="aw-grid" style="--gc:${f.cols.length}"><div class="aw-gh">${f.cols.map((c) => `<span>${esc(c.l)}</span>`).join("")}<span></span></div>
    ${rows.map((row, i) => `<div class="aw-gr">${f.cols.map((c) => `<div class="aw-gc"><span class="aw-gl">${esc(c.l)}</span>${cell(c, row, i)}</div>`).join("")}<div class="aw-gc aw-gx">${f.fixed && f.fixed(row) ? "" : `<button type="button" class="aw-btn aw-ghost sm" data-gdel="${f.k}|${i}">削除</button>`}</div></div>`).join("") || `<p class="aw-empty">まだありません。下のボタンで追加します。</p>`}
    <button type="button" class="aw-btn sm" data-gadd="${f.k}">${ico(IC.plus, 14)}${esc(f.add)}</button></div>`;
}
function formHTML() {
  const { form, step } = F, multi = form.steps.length > 1, last = step === form.steps.length - 1;
  return `<div class="aw-wiz ${multi ? "multi" : ""}" data-form="${form.as || F.id}">
    ${multi ? `<ol class="aw-steps" aria-label="ステップ">${form.steps.map((s, i) => `<li class="${i === step ? "cur" : i < step ? "done" : ""}" ${i === step ? 'aria-current="step"' : ""}>${i < step ? `<button type="button" data-step="${i}"><small>ステップ ${i + 1}</small>${esc(s.t)}</button>` : `<span><small>ステップ ${i + 1}</small>${esc(s.t)}</span>`}</li>`).join("")}</ol>` : ""}
    <div class="aw-wmain">
      ${multi ? `<p class="aw-stepm">ステップ ${step + 1} / ${form.steps.length}</p>` : ""}
      <section class="aw-card aw-fcard"><h2 class="aw-h2">${esc(form.steps[step].t)}</h2>${form.steps[step].fields.map(fieldHTML).join("")}</section>
      <div class="aw-actions"><button type="button" class="aw-btn aw-ghost" id="aw-cancel">キャンセル</button>${step > 0 ? `<button type="button" class="aw-btn" id="aw-back">前へ</button>` : ""}${last ? `<button type="button" class="aw-btn aw-pri" id="aw-submit">${esc(form.submit)}</button>` : `<button type="button" class="aw-btn aw-pri" id="aw-next">次へ</button>`}</div>
    </div></div>`;
}

/* =====================================================================
   画面全体
   ===================================================================== */
function listHTML() {
  const P = PAGES[`${nav.svc}:${nav.page}`]; const rows = P.rows(); const cur = rows.find((r) => P.id(r) === sel);
  const head = `<div class="aw-ch"><h2 class="aw-h2">${esc(P.t)} <span class="aw-cnt">(${rows.length})</span></h2><div class="aw-cha">
    ${P.create ? `<button type="button" class="aw-btn aw-pri" data-create="${nav.svc}:${nav.page}">${ico(IC.plus, 14)}${esc(P.create[0])}</button>` : P.createFn ? `<button type="button" class="aw-btn aw-pri" data-createfn="${nav.svc}:${nav.page}">${esc(P.createFn[0])}</button>` : P.createOff ? `<button type="button" class="aw-btn" disabled title="この練習では使いません">${esc(P.createOff)}</button>` : ""}</div></div>`;
  const table = `<div class="aw-tw"><table class="aw-tbl"><thead><tr>${P.ro ? "" : `<th class="aw-sel"><span class="sr">選択</span></th>`}${P.cols.map(([h]) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>
    ${rows.map((r) => { const id = P.id(r), on = id === sel; return `<tr class="aw-row ${on ? "on" : ""}" data-id="${esc(id)}">${P.ro ? "" : `<td class="aw-sel"><input type="radio" name="aw-rowsel" ${on ? "checked" : ""} aria-label="${esc(id)} を選択"></td>`}${P.cols.map(([, fn]) => `<td>${fn(r)}</td>`).join("")}</tr>`; }).join("") || `<tr><td colspan="${P.cols.length + 1}" class="aw-empty aw-empty-big">${esc(P.t)}がありません。${P.create ? `右上の「${esc(P.create[0])}」から作ります。` : ""}</td></tr>`}
    </tbody></table></div>`;
  const hintSel = !P.ro && rows.length && !cur && (P.dos || P.detail) ? `<p class="aw-tip">${ico(IC.chev, 14)}行を選ぶと、下に詳細と操作ボタンが出ます。</p>` : "";
  const detail = cur && (P.detail || P.dos) ? `<section class="aw-card aw-detail" aria-label="${esc(P.id(cur))} の詳細"><div class="aw-ch"><h3 class="aw-h3">${esc(cur.name || P.id(cur))}</h3><div class="aw-cha">${(P.dos?.(cur) || []).map((d) => `<button type="button" class="aw-btn ${d.pri ? "aw-pri" : ""} ${d.del ? "aw-danger" : ""}" data-do="${d.k}" data-for="${esc(P.id(cur))}">${esc(d.l)}</button>`).join("")}</div></div>${P.detail ? P.detail(cur) : ""}</section>` : "";
  return `<section class="aw-card">${head}${table}${hintSel}</section>${detail}`;
}
function sideHTML() {
  const sv = SVCS[nav.svc];
  return `<aside class="aw-side ${sideOpen ? "open" : ""}" aria-label="${esc(sv.name)} のメニュー"><div class="aw-sideh"><b>${esc(sv.name)}</b><button type="button" class="aw-ib aw-sidex" id="aw-sideclose" aria-label="メニューを閉じる">${ico(IC.x)}</button></div>
    ${sv.nav.map(([g, items]) => `${g ? `<p class="aw-sg">${esc(g)}</p>` : ""}<ul>${items.map(([k, l]) => k === "-" ? `<li><span class="aw-nl off" title="この練習では使いません">${esc(l)}</span></li>` : `<li><button type="button" class="aw-nl ${nav.page === k ? "on" : ""}" data-page="${nav.svc}:${k}" ${nav.page === k ? 'aria-current="page"' : ""}>${esc(l)}</button></li>`).join("")}</ul>`).join("")}</aside>`;
}
function headerHTML() {
  const sv = SVCS[nav.svc], glob = sv.global;
  const hits = q ? Object.keys(SVCS).filter((k) => (SVCS[k].name + " " + SVCS[k].desc + " " + KEYWORDS[k]).toLowerCase().includes(q.toLowerCase())) : [];
  return `<header class="aw-top">
    <button type="button" class="aw-ib aw-menu" id="aw-menu" aria-label="${esc(sv.name)} のメニューを開く" aria-expanded="${sideOpen}">${ico(IC.menu, 18)}</button>
    <button type="button" class="aw-topb" id="aw-svcbtn" aria-expanded="${svcOpen}">${ico(IC.grid, 15)}<span>サービス</span></button>
    <div class="aw-search"><label class="sr" for="aw-q">サービスを検索</label>${ico(IC.search, 15)}<input id="aw-q" value="${esc(q)}" placeholder="サービスを検索" title="${isMac ? "Option" : "Alt"}+S で検索" autocomplete="off">
      ${q ? `<div class="aw-pop aw-hits" role="listbox">${hits.map((k) => `<button type="button" data-svcgo="${k}"><b>${esc(SVCS[k].name)}</b><small>${esc(SVCS[k].desc)}</small></button>`).join("") || `<p class="aw-empty">見つかりません</p>`}</div>` : ""}</div>
    <label class="aw-region"><span class="sr">リージョン</span>${ico(IC.globe, 15)}<select id="aw-region" ${glob ? "disabled" : ""}>${glob ? `<option>グローバル</option>` : REGIONS.map(([a, b]) => `<option value="${a}" ${a === S.region ? "selected" : ""}>${root.clientWidth < 640 ? b.replace(/^.*（(.*)）$/, "$1") : b}</option>`).join("")}</select></label>
    ${svcOpen ? `<div class="aw-pop aw-svcs">${Object.entries(SVCS).map(([k, s]) => `<button type="button" data-svcgo="${k}"><b>${esc(s.name)}</b><small>${esc(s.desc)}</small></button>`).join("")}</div>` : ""}
  </header>
  <div class="aw-notice" role="note">練習用シミュレーター（非公式・AWSとは関係ありません）<span class="aw-lg">・本物のAWSには接続しません</span></div>`;
}
const favMain = () => [...task.svc, ...(task.svc.includes(nav.svc) ? [] : [nav.svc])];
const favList = () => (favOpen ? [...favMain(), ...Object.keys(SVCS).filter((k) => !favMain().includes(k))] : favMain());
// クラウドプラクティショナー（CLF）向け：基本の操作・料金・監視・セキュリティのお題だけ
const CLF_IDS = ["a1", "a2", "a5", "a9", "a10", "a11", "a19", "a36", "a42"];
const pool = () => (EXAM === "aws" ? TASKS.filter((t) => CLF_IDS.includes(t.id)) : TASKS);
function taskBarHTML() {
  const i = pool().indexOf(task);
  return `<div class="aw-task">
    <div class="aw-tt"><span class="aw-tag ${task.type}">${ico(task.type === "fix" ? IC.wrench : IC.plus, 12)}${TYPES[task.type]}</span><b>お題 ${i + 1}/${pool().length}：${esc(task.title)}</b></div>
    <div class="aw-tbtns"><button type="button" class="aw-btn sm" id="aw-req" aria-label="要件と手順">${ico(IC.doc, 14)}<span class="aw-lg">要件と手順</span><span class="aw-sm">要件</span></button><button type="button" class="aw-btn sm aw-grade" id="aw-grade">${ico(IC.check, 14)}採点する</button></div>
    <div class="aw-coach" id="aw-coach" aria-live="polite"></div>
  </div>
  <nav class="aw-fav" aria-label="サービスの切り替え"><span class="aw-favl">お気に入り</span>${favList().map((k) => `<button type="button" class="aw-chip ${nav.svc === k ? "on" : ""} ${task.svc.includes(k) ? "" : "dim"}" data-svc="${k}" ${nav.svc === k ? 'aria-current="true"' : ""}>${esc(SVCS[k].short || SVCS[k].name)}</button>`).join("")}<button type="button" class="aw-chip dim aw-favmore" id="aw-favmore" aria-expanded="${favOpen}">${favOpen ? "閉じる" : `その他 ${Object.keys(SVCS).length - favMain().length}`}</button></nav>`;
}
function render() {
  const fk = focusKey(); const body = root.querySelector(".aw-body"); const st = body ? body.scrollTop : 0;
  const P = PAGES[`${nav.svc}:${nav.page}`];
  root.innerHTML = `<div class="aw">${headerHTML()}${taskBarHTML()}
    <div class="aw-shell">${sideHTML()}${sideOpen ? `<div class="aw-scrim" id="aw-scrim"></div>` : ""}
      <main class="aw-body" id="aw-body"><div class="aw-page">
        <nav class="aw-bc" aria-label="パンくず"><span>${esc(SVCS[nav.svc].name)}</span>${ico(IC.chev, 12)}${F ? `<button type="button" class="aw-link" id="aw-bcback">${esc(P.t)}</button>${ico(IC.chev, 12)}<span>${esc(F.form.title)}</span>` : `<span>${esc(P.t)}</span>`}</nav>
        ${F ? `<h1 class="aw-h1">${esc(F.form.title)}</h1>${formHTML()}` : `<h1 class="aw-h1 sr">${esc(P.t)}</h1>${listHTML()}`}
      </div></main></div>
    ${modal ? modalHTML() : ""}
    <div class="aw-toast" id="aw-toast" role="status" aria-live="polite"></div></div>`;
  const nb = root.querySelector(".aw-body"); if (nb) nb.scrollTop = st;
  restoreFocus(fk);
  // ダイアログを開いたら、中の最初のボタンへフォーカスを移す（キーボード・読み上げで迷わない）
  if (modal && !root.querySelector(".aw-modal").contains(document.activeElement)) root.querySelector(".aw-mbox .aw-mf .aw-pri, .aw-mbox .aw-mf button, .aw-mbox button")?.focus({ preventScroll: true });
  updateCoach();
}
const scrollTop = () => { const b = root.querySelector(".aw-body"); if (b) b.scrollTop = 0; };
function focusKey() { const a = document.activeElement; if (!a || !root.contains(a)) return null; for (const k of ["data-v", "data-g", "data-mq", "data-m", "data-azc", "data-azs"]) if (a.hasAttribute(k)) return `[${k}="${a.getAttribute(k)}"]${a.type === "radio" || a.type === "checkbox" ? `[value="${CSS.escape(a.value)}"]` : ""}`; return a.id ? `#${a.id}` : null; }
function restoreFocus(k) { if (!k) return; const el = root.querySelector(k); if (el) { el.focus({ preventScroll: true }); if (el.setSelectionRange && el.type !== "number") try { el.setSelectionRange(el.value.length, el.value.length); } catch {} } }

/* ---------- 要件・採点・できた（ダイアログ） ---------- */
const lessonLinks = (ids) => EXAM !== "saa" ? "" : `<div class="aw-lessons">${ids.map((id) => `<a class="aw-lesson" href="#/lesson/${id}">${ico(IC.book, 15)}<span><small>${esc(id)}</small>${esc(LESSONS[id] || "レッスン")}</span>${ico(IC.chev, 14)}</a>`).join("")}</div>`;
function modalHTML() {
  const close = `<button type="button" class="aw-ib" data-close aria-label="閉じる">${ico(IC.x)}</button>`;
  if (modal.kind === "intro") return `<div class="aw-modal" role="dialog" aria-modal="true" aria-labelledby="aw-mt"><div class="aw-mbox"><div class="aw-mh"><h2 id="aw-mt">はじめての方へ</h2></div><div class="aw-mb">
    <p><b>この練習でやること</b>：AWS のマネジメントコンソールと同じ並び・同じ用語の練習用画面で、要件どおりにリソースを作ったり、誤った設定を直したりします。本物の AWS にはつながらないので、何をしても料金はかかりません。</p>
    <ul class="aw-anat"><li><b>いちばん上</b>：サービスの検索・リージョン（アジアパシフィック（東京））</li><li><b>お気に入り</b>：サービスの切り替え</li><li><b>左</b>：サービスのメニュー（スマホは左上のボタン）</li><li><b>まん中</b>：一覧 → 行を選ぶと詳細と操作ボタン、「作成」でウィザード</li></ul>
    <p>「次にやること」が1つずつ案内し、押す場所を<span class="aw-hlsample">青く光らせ</span>ます。終わったら「採点する」を押します。</p></div>
    <div class="aw-mf"><button type="button" class="aw-btn aw-pri" id="aw-introok">はじめる</button></div></div></div>`;
  if (modal.kind === "req") return `<div class="aw-modal" role="dialog" aria-modal="true" aria-labelledby="aw-mt"><div class="aw-mbox"><div class="aw-mh"><h2 id="aw-mt"><span class="aw-tag ${task.type}">${TYPES[task.type]}</span>${esc(task.title)}</h2>${close}</div><div class="aw-mb">
    <div class="aw-meta"><span>${esc(task.cat)}</span><span>${esc(task.level)}</span></div>
    ${task.symptom ? `<div class="aw-symptom"><b>${ico(IC.wrench, 14)}症状</b><p>${esc(task.symptom)}</p></div>` : ""}
    <p>${esc(task.goal)}</p>
    <h3 class="aw-h4">要件</h3><ul class="aw-reqs">${task.req.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    ${task.type === "fix" ? `<details class="aw-det"><summary>調べ方のヒントを見る</summary><ol class="aw-reqs">${task.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></details>` : `<h3 class="aw-h4">手順のヒント</h3><ol class="aw-reqs">${task.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`}
    ${task.note ? `<p class="aw-info">${esc(task.note)}</p>` : ""}
    <h3 class="aw-h4">関係するレッスン</h3>${lessonLinks(task.lessons)}</div>
    <div class="aw-mf"><button type="button" class="aw-btn aw-danger aw-ghost" id="aw-reset">${ico(IC.redo, 14)}最初からやり直す</button><button type="button" class="aw-btn aw-pri" data-close>はじめる</button></div></div></div>`;
  if (modal.kind === "reset") return `<div class="aw-modal" role="dialog" aria-modal="true" aria-labelledby="aw-mt"><div class="aw-mbox sm"><div class="aw-mh"><h2 id="aw-mt">最初からやり直しますか？</h2></div><div class="aw-mb"><p>このお題で作ったものはすべて消え、お題の最初の状態に戻ります。</p></div><div class="aw-mf"><button type="button" class="aw-btn aw-ghost" data-close>キャンセル</button><button type="button" class="aw-btn aw-danger" id="aw-resetok">やり直す</button></div></div></div>`;
  if (modal.kind === "del") return `<div class="aw-modal" role="dialog" aria-modal="true" aria-labelledby="aw-mt"><div class="aw-mbox sm"><div class="aw-mh"><h2 id="aw-mt">削除しますか？</h2></div><div class="aw-mb"><p>「${esc(modal.id)}」を削除します。この練習の中だけで消えます（本物では元に戻せません）。</p>${modal.err ? `<p class="aw-err" role="alert">${ico(IC.ng, 14)}${esc(modal.err)}</p>` : ""}</div><div class="aw-mf"><button type="button" class="aw-btn aw-ghost" data-close>キャンセル</button>${modal.err ? "" : `<button type="button" class="aw-btn aw-danger" id="aw-delok">削除</button>`}</div></div></div>`;
  if (modal.kind === "res") {
    const g = grade, next = pool()[pool().indexOf(task) + 1];
    return `<div class="aw-modal aw-side-modal" role="dialog" aria-modal="true" aria-labelledby="aw-mt"><div class="aw-mbox"><div class="aw-mh"><h2 id="aw-mt">採点結果</h2>${close}</div><div class="aw-mb">
      <div class="aw-score ${g.all ? "ok" : "ng"}">${ico(g.all ? IC.ok : IC.ng, 22)}<div><b>${g.all ? "できた！" : `あと ${g.checks.length - g.okN} 項目`}</b><span>${g.okN} / ${g.checks.length} 項目が要件どおり</span></div></div>
      ${g.all ? `<div class="aw-done"><h3 class="aw-h4">実務ではこう使う</h3><p>${esc(task.practice)}</p><h3 class="aw-h4">試験の観点</h3><ul class="aw-pts">${task.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><h3 class="aw-h4">関係するレッスン</h3>${lessonLinks(task.lessons)}</div>` : ""}
      <ul class="aw-checks">${g.checks.map((c) => `<li class="${c.ok ? "ok" : "ng"}"><span class="aw-cm">${ico(c.ok ? IC.ok : IC.ng, 14)}${c.ok ? "OK" : "未達"}</span><div><b>${esc(c.label)}</b>${c.ok ? "" : `<p>${esc(c.hint)}</p>${c.lesson && EXAM === "saa" ? `<a class="aw-link" href="#/lesson/${c.lesson}">${ico(IC.book, 13)}レッスン「${esc(LESSONS[c.lesson] || c.lesson)}」で確かめる</a>` : ""}`}</div></li>`).join("")}</ul></div>
      <div class="aw-mf">${g.all ? (next ? `<button type="button" class="aw-btn aw-pri" id="aw-nexttask">次のお題へ：${esc(next.title)}</button>` : `<a class="aw-btn aw-pri" href="#/train">お題の一覧へ</a>`) : `<button type="button" class="aw-btn aw-pri" data-close>直しに戻る</button>`}</div></div></div>`;
  }
  return "";
}
function runGrade() {
  const checks = task.checks(S), okN = checks.filter((c) => c.ok).length, all = okN === checks.length;
  grade = { checks, okN, all };
  if (all) { let d = {}; try { d = JSON.parse(localStorage.getItem("shikakunote.train.done") || "{}"); } catch {} d[task.id] = Date.now(); try { localStorage.setItem("shikakunote.train.done", JSON.stringify(d)); } catch {} }
  modal = { kind: "res" }; render();
}

/* ---------- コーチ（次の一手だけを示して、押す場所を光らせる） ---------- */
const INTRO_KEY = "shikakunote.train.intro.aws";
function visible(el) { return !!el && el.getClientRects().length > 0 && !el.closest("[hidden]"); }
function fieldDone(e) {
  const k = e.closest("[data-f]")?.dataset.f; if (!k || !F.touched?.[k]) return false;
  const v = F.vals[k];
  return Array.isArray(v) ? v.length > 0 : v && typeof v === "object" ? Object.keys(v).length > 0 : v === true || (typeof v === "string" && v.trim() !== "") || typeof v === "number";
}
/* お題ごとの「入れる値」（train_aws_fill.js）に沿って、まだ合っていない最初の項目と、その値を案内する。
   値は画面に出る文字（選択肢の表示名の一部・リソースの名前）で書いてあり、表示名に含まれていれば合っているとみなす */
const optText = (o) => (o?.textContent || "").replace(/\s+/g, " ").trim();
const hit = (label, value, want) => { const w = String(want); return value === w || label === w || label.includes(w); };
// 完全に同じ名前を優先し、なければ「含む」で探す（「HTTP」で「HTTPS」を選ばないように）
const pick = (items, lab, val, want) => { const w = String(want); return items.find((x) => val(x) === w || lab(x) === w) || items.find((x) => lab(x).includes(w)); };
const fLabel = (f) => String(f.l || f.cl || f.k).replace(/\s*-\s*オプション$/, "");
function wantStep(want) {
  const wiz = root.querySelector(".aw-wiz"); if (!wiz) return null;
  for (const [k, w] of Object.entries(want)) {
    const box = wiz.querySelector(`[data-f="${k}"]`); if (!box || !visible(box)) continue;
    const f = allFields(F.form).find((x) => x.k === k); if (!f) continue;
    const lab = fLabel(f);
    if (f.t === "text" || f.t === "num" || f.t === "area") {
      const el = box.querySelector("input,textarea"); if (String(el?.value ?? "").trim() === String(w)) continue;
      return { el, say: `「${lab}」に「${w}」と入力`, act: { kind: "type", v: String(w) } };
    }
    if (f.t === "sel" || f.t === "eip") {
      const sel = box.querySelector("select"); const o = pick([...sel.options], optText, (x) => x.value, w);
      if (o && sel.value === o.value) continue;
      return { el: sel, say: `「${lab}」で「${w}」を選ぶ`, act: { kind: "select", v: String(w) } };
    }
    if (f.t === "radio") {
      const o = pick([...box.querySelectorAll("input[type=radio]")], (x) => optText(x.closest("label")), (x) => x.value, w);
      if (!o || o.checked) continue;
      return { el: o.closest("label") || o, say: `「${lab}」で「${w}」を選ぶ`, act: { kind: "click" } };
    }
    if (f.t === "check") {
      const c = box.querySelector("input[type=checkbox]"); if (!c || c.checked === !!w) continue;
      return { el: c.closest("label") || c, say: `「${f.cl || lab}」のチェックを${w ? "入れる" : "外す"}`, act: { kind: "click" } };
    }
    if (f.t === "multi") {
      for (const x of [].concat(w)) {
        const o = pick([...box.querySelectorAll("input[type=checkbox]")], (i) => optText(i.closest("label")), (i) => i.value, x);
        if (!o) { const q = box.querySelector("[data-mq]"); if (q) return { el: q, say: `「${lab}」の絞り込みに「${x}」と入力`, act: { kind: "type", v: String(x) } }; continue; }
        if (o.checked) continue;
        return { el: o.closest("label") || o, say: `「${lab}」で「${x}」にチェック`, act: { kind: "click" } };
      }
      continue;
    }
    if (f.t === "azmap") {
      for (const [az, sn] of Object.entries(w)) {
        const c = box.querySelector(`[data-azc="${az}"]`);
        if (c && !c.checked) return { el: c.closest("label") || c, say: `「${az}」にチェック`, act: { kind: "click" } };
        const sel = box.querySelector(`[data-azs="${az}"]`); if (!sel) continue;
        const o = pick([...sel.options], optText, (x) => x.value, sn);
        if (o && sel.value !== o.value) return { el: sel, say: `「${az}」のサブネットで「${sn}」を選ぶ`, act: { kind: "select", v: String(sn) } };
      }
      continue;
    }
    if (f.t === "grid") {
      const rows = [...box.querySelectorAll(".aw-gr")].filter((r) => r.querySelector("[data-g],[data-gdel]") && r.querySelector("[data-gdel]"));
      for (let j = 0; j < w.length; j++) {
        const row = rows[j];
        if (!row) { const add = box.querySelector("[data-gadd]"); return { el: add, say: `「${f.add}」を押す`, act: { kind: "click" } }; }
        for (const [ck, cv] of Object.entries(w[j])) {
          const el = row.querySelector(`[data-g$="|${ck}"]`); if (!el) continue;
          const col = (el.getAttribute("aria-label") || ck);
          if (el.tagName === "SELECT") { const o = pick([...el.options], optText, (x) => x.value, cv); if (o && el.value === o.value) continue; return { el, say: `「${col}」で「${cv}」を選ぶ`, act: { kind: "select", v: String(cv) } }; }
          if (String(el.value).trim() === String(cv)) continue;
          return { el, say: `「${col}」に「${cv}」と入力`, act: { kind: "type", v: String(cv) } };
        }
      }
      // 要らない行が残っていれば削除する
      if (rows.length > w.length) { const del = rows[w.length].querySelector("[data-gdel]"); return { el: del, say: `${w.length + 1}行目の「削除」を押す`, act: { kind: "click" } }; }
      continue;
    }
  }
  return null;
}
function resolveTarget(targets) {
  if (F && WANT) {
    let ws = null; try { ws = wantStep(WANT); } catch (e) { console.warn("nav", e); }
    if (ws) return { ...ws, btn: true };
    const bad = [...root.querySelectorAll(".aw-f.err")].find(visible);
    if (bad) return { el: bad, err: true };
    const nb = root.querySelector("#aw-next") || root.querySelector("#aw-submit");
    return { el: nb, say: `${describe(nb)}${nb?.id === "aw-next" ? "（次の画面へ）" : ""}`, act: { kind: "click" } };
  }
  if (F) {
    // 入力エラー（赤字）が出ている項目があれば、まずそこを直す
    const bad = [...root.querySelectorAll(".aw-f.err")].find(visible);
    if (bad) return { el: bad, err: true };
    const mine = targets.filter((t) => t.includes(`[data-form="${F.form.as || F.id}"]`));
    if (!mine.length) return { el: root.querySelector("#aw-cancel"), off: true };
    // 触って値を入れた項目は済みとみなし、次の項目へ。全部済んだら「次へ」／作成ボタンへ進める
    const el = mine.map((t) => root.querySelector(t)).filter(visible).find((e) => !fieldDone(e));
    return { el: el || root.querySelector("#aw-next") || root.querySelector("#aw-submit"), btn: !!el };
  }
  for (const t of targets) { const el = root.querySelector(t); if (!el) continue; if (visible(el) && !(el.closest(".aw-side") && el.getBoundingClientRect().right <= 0)) return { el }; if (el.closest(".aw-side")) return { el: root.querySelector("#aw-menu") }; }
  return { el: null };
}
function named(o, path = "", out = {}) {
  if (Array.isArray(o)) { o.forEach((x) => { if (x && typeof x === "object" && typeof x.name === "string" && x.name && x.name !== "default") { const k = path + "\u0000" + x.name; out[k] = (out[k] || 0) + 1; } }); return out; }
  if (o && typeof o === "object") for (const k of Object.keys(o)) named(o[k], path + "." + k, out);
  return out;
}
function detectOops(checks) {
  const sig = JSON.stringify(S), oks = checks.map((c) => c.ok), names = named(S), prev = prevCk;
  if (prev) oks.forEach((ok, j) => { if (ok && !prev.oks[j]) earned.add(j); });
  prevCk = { sig, oks, names };
  if (oops) {
    if (oops.kind === "dup" && (names[oops.key] || 0) < oops.n) oops = null;
    else if (oops.kind === "lost" && checks[oops.idx]?.ok) oops = null;
  }
  // ナビが「削除して作り直す」と案内していたときは、外れて当然なので出さない
  if (!prev || prev.sig === sig || oops || F || navDel) return;
  const lost = oks.findIndex((ok, j) => !ok && prev.oks[j] && earned.has(j));
  const tail = "本物のコンソールに「元に戻す」はないので、削除して作り直します。この練習では1つ前に戻せます。";
  if (lost >= 0) { oops = { kind: "lost", idx: lost, msg: `いまの操作で、できていた「${checks[lost].label}」が外れました。${tail}` }; return; }
  const dup = Object.keys(names).find((k) => names[k] > 1 && names[k] > (prev.names[k] || 0));
  if (dup) oops = { kind: "dup", key: dup, n: names[dup], msg: `「${dup.split("\u0000")[1]}」という名前のものが${names[dup]}つになりました。1つでよければ、重なった方は要りません。${tail}` };
}
function updateCoach() {
  const box = root?.querySelector("#aw-coach"); if (!box) return;
  const checks = task.checks(S), i = checks.findIndex((c) => !c.ok), total = checks.length, on = navOn();
  detectOops(checks);
  NAV?.progress(checks.filter((c) => c.ok).length, total);
  let n, t, how, targets, hide = false;
  if (i >= 0) { n = i + 1; t = checks[i].label; how = checks[i].learn || checks[i].hint; targets = checks[i].target || [];
    // 「直す」お題は、原因を自分で探せるように、頼まれるまで答え（光らせる場所）を出さない
    if (task.type === "fix" && reveal !== i) { hide = true; t = "症状の原因を探して直す"; how = "「要件」で症状を読み、一覧や詳細（ルート・サブネット・設定）を見比べて、要件に合わないところを探します。"; targets = []; } }
  else if (!grade?.all) { n = total; t = "採点して確かめる"; how = "要件をすべて満たしたようです。上の「採点する」を押します。"; targets = ["#aw-grade"]; }
  else { n = total; t = "できた！"; how = "採点結果の「次のお題へ」から続けられます。"; targets = ["#aw-grade"]; }
  if (!hide && /^\[data-do="delete"\]/.test(targets[0] || "") && !/作り直|削除/.test(how)) how += "（作ったあとに直すには、削除して作り直します）";
  WANT = null;
  if (F && i >= 0 && !hide) { const fl = FILL[task.id]?.[i]; WANT = fl?.[F.id] || fl?.[F.form.as] || null; }
  navDel = !hide && i >= 0 && (/\[data-do="delete"\]/.test(targets.join(" ")) || /削除/.test(how));
  let r = resolveTarget(targets);
  // 行を選び終えたのに先の案内がないとき：説明が「削除」なら、その行の「削除」へ進める
  if (!F && r.el?.matches?.(".aw-row.on") && /削除/.test(how)) { const d = root.querySelector(`[data-do="delete"][data-for="${r.el.dataset.id}"]`); if (d && visible(d)) r = { el: d }; }
  const extra = F && r.off ? "（いま開いているのは別の画面です。「キャンセル」で戻ります）" : F && r.btn ? "（入力したら「次へ」または作成ボタンを押します）" : "";
  if (!on && !hide && i >= 0) how = "ナビはOFFです。要件を見ながら自分で進めます。";
  box.classList.toggle("open", coachOpen || listOpen);
  // 「直す」お題では、まだ見つけていない手順の中身は伏せる
  const steps = listOpen ? stepsHtml(checks, i, task.type === "fix" && reveal < 0) : "";
  // いまの操作（光らせる場所で何をするか）を一言で
  const say = !on || !r.el || modal ? "" : r.say ? r.say : r.off ? "「キャンセル」を押して、いまの画面を閉じる" : r.el.id === "aw-menu" ? "左上のメニュー（三本線）を開く" : r.el.matches(".aw-row") ? `「${r.el.dataset.id}」の行を押して選ぶ` : describe(r.el);
  const showOops = !!oops && on && !modal;
  box.innerHTML = `<span class="aw-cn">${hide ? "調べる" : `次にやること ${Math.min(n, total)}/${total}`}</span><div class="aw-cb">${showOops ? oopsHtml(oops.msg, "") : ""}<b>${esc(t)}</b>${say && !showOops ? nowHtml(say, r.err ? "赤い字の説明に合わせて直し、もう一度「次へ」か作成ボタンを押す" : r.btn ? "入力・選択できたら「次へ」か作成ボタンを押す" : "") : ""}<p>${esc(how)}${on && !r.btn ? esc(extra) : ""}</p>
    <div class="aw-cbtns">${hide ? `<button type="button" class="aw-link" id="aw-reveal">ヒントを見る</button>` : ""}<button type="button" class="aw-link aw-more" id="aw-more" aria-expanded="${coachOpen}">${coachOpen ? "たたむ" : "続きを読む"}</button></div>${barHtml(listOpen)}${steps}</div>`;
  root.querySelectorAll(".aw-hl,.aw-hl2").forEach((e) => e.classList.remove("aw-hl", "aw-hl2"));
  box.querySelectorAll("[data-oops]").forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); if (b.dataset.oops === "undo") { const j = HIST.undo(); if (j) { S = JSON.parse(j); try { localStorage.setItem(saveKey, j); } catch {} sel = null; grade = null; toast("1つ前に戻しました"); } } oops = null; prevCk = null; render(); }));
  if (showOops) { const u = box.querySelector(".tn-undo"); u.classList.add("aw-hl"); box.classList.add("open"); NAV?.point(u, "まちがえたら、ここで1つ前に戻せます"); window.__trNav = { el: u, act: null, say: "まちがえたら、ここで1つ前に戻せます" }; return; }
  if (r.el && !modal && on) {
    r.el.classList.add("aw-hl"); if (r.btn) (root.querySelector("#aw-next") || root.querySelector("#aw-submit"))?.classList.add("aw-hl2");
    if (r.el.closest(".aw-body")) r.el.scrollIntoView({ block: "nearest", inline: "nearest" });
    NAV?.point(r.el, say);
    window.__trNav = { el: r.el, act: r.act || null, say }; // 自動の通し確認用
  } else NAV?.clear();
}

/* ---------- 操作（すべてここで受ける） ---------- */
function goSvc(k, page) { nav = { svc: k, page: page || SVCS[k].nav.flatMap(([, it]) => it).find(([p]) => p !== "-")[0] }; sel = null; F = null; sideOpen = false; svcOpen = false; q = ""; render(); scrollTop(); }
function onClick(e) {
  const b = (s) => e.target.closest(s);
  const fk = F && e.target.closest?.("[data-f]")?.dataset.f; if (fk) F.touched[fk] = 1;
  let el;
  if (svcOpen && !b("#aw-svcbtn") && !b(".aw-svcs")) { svcOpen = false; if (!b("[data-svcgo]")) return render(); }
  if (b("[data-close]")) { modal = null; return render(); }
  if (b("#aw-introok")) { try { localStorage.setItem(INTRO_KEY, "1"); } catch {} modal = S.touched ? null : { kind: "req" }; return render(); }
  if (b("#aw-req")) { modal = { kind: "req" }; return render(); }
  if (b("#aw-reset")) { modal = { kind: "reset" }; return render(); }
  if (b("#aw-resetok")) { S = task.seed(); grade = null; sel = null; F = null; modal = null; try { localStorage.removeItem(saveKey); } catch {} nav = { svc: task.svc[0], page: firstPage(task.svc[0]) }; render(); toast("最初の状態に戻しました"); return; }
  if (b("#aw-grade")) return runGrade();
  if (b("#aw-reveal")) { reveal = task.checks(S).findIndex((c) => !c.ok); coachOpen = true; return updateCoach(); }
  if (b("#aw-more")) { coachOpen = !coachOpen; return updateCoach(); }
  if ((el = b("[data-tn]"))) { if (el.dataset.tn === "list") listOpen = !listOpen; else setNavOn(!navOn()); return updateCoach(); }
  if (b("#aw-favmore")) { favOpen = !favOpen; return render(); }
  if (b("#aw-nexttask")) { modal = null; return openTask(pool()[pool().indexOf(task) + 1]); }
  if (b("#aw-delok")) { const P = PAGES[modal.page]; const r = P.rows().find((x) => P.id(x) === modal.id); const err = r && P.del(r); if (err) { modal.err = err; return render(); } modal = null; sel = null; persist(); render(); return toast("削除しました"); }
  if (b("#aw-menu")) { sideOpen = !sideOpen; return render(); }
  if (b("#aw-sideclose") || b("#aw-scrim")) { sideOpen = false; return render(); }
  if (b("#aw-svcbtn")) { svcOpen = !svcOpen; return render(); }
  if ((el = b("[data-svcgo]"))) return goSvc(el.dataset.svcgo);
  if ((el = b("[data-svc]"))) return goSvc(el.dataset.svc);
  if ((el = b("[data-page]"))) { const [s, p] = el.dataset.page.split(":"); return goSvc(s, p); }
  if ((el = b("[data-create]"))) return openForm(PAGES[el.dataset.create].create[1]);
  if ((el = b("[data-createfn]"))) { const msg = PAGES[el.dataset.createfn].createFn[1](); persist(); render(); return toast(msg); }
  if ((el = b("[data-do]"))) {
    const P = PAGES[`${nav.svc}:${nav.page}`], r = P.rows().find((x) => P.id(x) === el.dataset.for), d = r && P.dos(r).find((x) => x.k === el.dataset.do); if (!d) return;
    if (d.del) { modal = { kind: "del", page: `${nav.svc}:${nav.page}`, id: P.id(r) }; return render(); }
    if (d.form) return openForm(d.form, r);
    if (d.fn) { const msg = d.fn(); persist(); render(); return toast(msg); }
  }
  if ((el = b(".aw-row")) && !b("a")) { sel = el.dataset.id; render(); root.querySelector(".aw-detail")?.scrollIntoView({ block: "nearest" }); return; }
  if (!F) return;
  if (b("#aw-cancel") || b("#aw-bcback")) { const pg = F.form.page; F = null; nav.page = pg.split(":")[1]; render(); return; }
  if (b("#aw-back")) { F.step--; F.errs = {}; render(); scrollTop(); return; }
  if (b("#aw-next")) { if (validateStep(F.step)) { F.step++; render(); scrollTop(); } else { render(); focusErr(); } return; }
  if ((el = b("[data-step]"))) { F.step = +el.dataset.step; F.errs = {}; render(); return; }
  if (b("#aw-submit")) return submitForm();
  if ((el = b("[data-gadd]"))) { const f = allFields(F.form).find((x) => x.k === el.dataset.gadd); F.vals[f.k].push(f.blank()); render(); return; }
  if ((el = b("[data-gdel]"))) { const [k, i] = el.dataset.gdel.split("|"); F.vals[k].splice(+i, 1); render(); return; }
  if ((el = b("[data-eipalloc]"))) { const e2 = allocEip(); F.vals[el.dataset.eipalloc] = e2.id; persist(); render(); toast(`Elastic IP ${e2.ip} を割り当てました`); return; }
}
function setGrid(key, val, re) { const [k, i, c] = key.split("|"); const f = allFields(F.form).find((x) => x.k === k), row = F.vals[k][+i]; row[c] = val; const col = f.cols.find((x) => x.k === c); if (re) { col.onset?.(row, val); render(); } }
function onInput(e) {
  const t = e.target;
  if (t.id === "aw-q") { q = t.value; svcOpen = false; render(); return; }
  if (!F) return;
  if (t.dataset.mq) { F.mq[t.dataset.mq] = t.value; render(); return; }
  if (t.dataset.v && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && t.type !== "radio" && t.type !== "checkbox"))) { F.vals[t.dataset.v] = t.value; F.touched[t.dataset.v] = 1; clearTimeout(coachT); coachT = setTimeout(updateCoach, 400); if (F.errs[t.dataset.v]) { delete F.errs[t.dataset.v]; t.closest(".aw-f")?.classList.remove("err"); t.closest(".aw-f")?.querySelector(".aw-err")?.remove(); t.removeAttribute("aria-invalid"); } return; }
  if (t.dataset.g && t.tagName === "INPUT") { setGrid(t.dataset.g, t.value, false); clearTimeout(coachT); coachT = setTimeout(updateCoach, 400); }
}
function onChange(e) {
  const t = e.target;
  if (t.id === "aw-region") { S.region = t.value; sel = null; persist(); render(); toast(`リージョンを「${regName(t.value)}」に切り替えました`); return; }
  if (!F) return;
  if (t.dataset.v) { const f = allFields(F.form).find((x) => x.k === t.dataset.v); if (t.type === "checkbox") F.vals[f.k] = t.checked; else if (t.type === "radio" || t.tagName === "SELECT") F.vals[f.k] = t.value; else return; delete F.errs[f.k]; if (f.k === "vpc") { if ("map" in F.vals) F.vals.map = {}; if ("subnets" in F.vals) F.vals.subnets = []; if ("rtbs" in F.vals) F.vals.rtbs = []; } render(); return; }
  if (t.dataset.g && t.tagName === "SELECT") return setGrid(t.dataset.g, t.value, true);
  if (t.dataset.m) { const a = F.vals[t.dataset.m]; if (t.checked) { if (!a.includes(t.value)) a.push(t.value); } else a.splice(a.indexOf(t.value), 1); delete F.errs[t.dataset.m]; render(); return; }
  if (t.dataset.azc) { const m = F.vals.map; if (t.checked) m[t.dataset.azc] = S.vpc.subnets.find((s) => s.vpc === F.vals.vpc && s.az === t.dataset.azc)?.id || ""; else delete m[t.dataset.azc]; render(); return; }
  if (t.dataset.azs) { F.vals.map[t.dataset.azs] = t.value; render(); return; }
}
// 本物と同じ：Alt+S（Mac は Option+S）でサービスの検索欄へ
bindKeys("aws", (e) => {
  if (!root?.isConnected || !root.querySelector("#aw-q")) return;
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyS") { e.preventDefault(); const qi = root.querySelector("#aw-q"); qi.focus(); qi.select?.(); }
});
function onKey(e) {
  if (e.key === "Escape") { if (modal && modal.kind !== "intro") { modal = null; render(); } else if (svcOpen || sideOpen || q) { svcOpen = false; sideOpen = false; q = ""; render(); } }
  if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("aw-row")) { e.preventDefault(); sel = e.target.dataset.id; render(); }
}

/* ---------- お題を開く ---------- */
const firstPage = (svc) => SVCS[svc].nav.flatMap(([, it]) => it).find(([p]) => p !== "-")[0];
function openTask(t) {
  task = t; saveKey = "shikakunote.train." + t.id; sel = null; F = null; grade = null; reveal = -1; coachOpen = false; listOpen = false; NAV?.reset(); q = ""; sideOpen = false; svcOpen = false; favOpen = false;
  try { S = JSON.parse(localStorage.getItem(saveKey)) || t.seed(); } catch { S = t.seed(); }
  fixState(S);
  HIST.reset(JSON.stringify(S)); oops = null; prevCk = null; earned = new Set();
  nav = { svc: t.svc[0], page: firstPage(t.svc[0]) };
  let seen = true; try { seen = localStorage.getItem(INTRO_KEY) === "1"; } catch {}
  modal = !seen ? { kind: "intro" } : S.touched ? null : { kind: "req" };
  render(); window.scrollTo(0, 0);
}
export function taskList(exam) {
  if (exam) EXAM = exam === "aws" ? "aws" : "saa";
  let done = {}; try { done = JSON.parse(localStorage.getItem("shikakunote.train.done") || "{}"); } catch {}
  return pool().map((t) => ({ id: t.id, title: t.title, app: t.app, goal: t.goal, cat: t.cat, level: t.level, type: t.type, done: !!done[t.id] }));
}
export function mount(el, taskId, exam) {
  EXAM = exam === "aws" ? "aws" : "saa"; NAV = createNav();
  root = el; root.classList.add("tr-full");
  root.addEventListener("click", onClick); root.addEventListener("input", onInput); root.addEventListener("change", onChange); root.addEventListener("keydown", onKey);
  openTask(pool().find((t) => t.id === taskId) || pool()[0]);
}

/* ---------- お題の一覧（分類・レベル・型で絞り込み。30本以上でも探せるように） ---------- */
let LF = { cat: "", level: "" };
export function renderList(el, exam) {
  const ts = taskList(exam), doneN = ts.filter((t) => t.done).length;
  const chip = (k, v, label, n) => `<button type="button" class="tl-chip ${LF[k] === v ? "on" : ""}" data-lf="${k}|${v}" aria-pressed="${LF[k] === v}">${esc(label)}${n != null ? `<span>${n}</span>` : ""}</button>`;
  const list = ts.filter((t) => (!LF.cat || inCat(t, LF.cat)) && (!LF.level || t.level === LF.level));
  el.innerHTML = `<div class="tl-prog cap">クリア ${doneN} / ${ts.length} 本</div>
    <div class="tl-filter" role="group" aria-label="分類で絞り込む">${chip("cat", "", "すべて", ts.length)}${CATS.map((c) => chip("cat", c, c, ts.filter((t) => inCat(t, c)).length)).filter((h, i) => ts.some((t) => inCat(t, CATS[i])) || LF.cat === CATS[i]).join("")}</div>
    <div class="tl-filter" role="group" aria-label="レベルで絞り込む">${chip("level", "", "全レベル")}${LEVELS.map((l) => chip("level", l, l)).join("")}</div>
    <div class="stack">${list.map((t) => `<a class="card press row tl-item" href="#/train/${t.id}"><span class="tl-ic ${t.done ? "done" : t.type}">${t.done ? ico(IC.ok, 20) : `<b>${pool().findIndex((x) => x.id === t.id) + 1}</b>`}</span><div style="flex:1;min-width:0"><div class="tl-tags"><span class="tl-tag ${t.type}">${TYPES[t.type]}</span><span class="tl-tag">${esc(t.cat)}</span><span class="tl-tag">${esc(t.level)}</span>${t.done ? `<span class="tl-tag ok">クリア</span>` : ""}</div><b style="color:var(--navy)">${esc(t.title)}</b><div class="cap">${esc(t.goal)}</div></div>${ico(IC.chev, 18)}</a>`).join("") || `<p class="cap">この条件のお題はまだありません。</p>`}</div>`;
  el.onclick = (e) => { const b = e.target.closest("[data-lf]"); if (!b) return; const [k, v] = b.dataset.lf.split("|"); LF[k] = v; renderList(el); };
}

import {
  Anchor, ArrowLeft, ArrowRight, BatteryCharging, BookOpen, Check, Cog, Crown,
  Dices, Feather, Fingerprint, KeyRound, LockKeyhole, Maximize, Minimize,
  Orbit, Sparkles, Swords, UserRound, UsersRound, Minus,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FACTORY_CHASSIS_PRESETS, ORIGIN_BACKGROUNDS } from '../../data/starterParts';
import { useGameStore } from '../../store/useGameStore';
import { OriginBackgroundId, OriginGender } from '../../types/character';
import { BodyFrame } from '../../types/parts';
import { RegionId } from '../../types/world';
import { InfoTip } from '../common/InfoTip';
import { InteractiveWorldMap } from '../world/InteractiveWorldMap';
import './prologue.css';

const origins: Record<OriginBackgroundId, [string, LucideIcon]> = {
  adventurer: ['冒险者', Swords],
  mage_apprentice: ['魔导学徒', BookOpen],
  port_mechanic: ['机械学徒', Cog],
  fallen_noble: ['落难贵族', Crown],
  custom: ['自定义', Feather],
};

const frames: Record<BodyFrame, [string, LucideIcon]> = {
  tiny_loli: ['娇小幼态', Orbit],
  petite_loli: ['纤巧萝莉', Orbit],
  standard_girl: ['标准少女', Cog],
  tall_maiden: ['修长少女', BatteryCharging],
  mature_tall: ['高挑御姐', BatteryCharging],
};

function Venus() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <circle cx="12" cy="8" r="5"/><path d="M12 13v8M8.5 17.5h7"/>
  </svg>;
}

function Mars() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <circle cx="9.5" cy="14.5" r="5"/><path d="M13.2 10.8 20 4M14.5 4H20v5.5"/>
  </svg>;
}

const genders = [['female', '女性', Venus], ['male', '男性', Mars], ['custom', '留白', Minus]] as const;

function Crest() {
  return <svg aria-hidden="true" viewBox="0 0 240 58" className="crest" fill="none" stroke="currentColor">
    {[1, -1].map(sign => <g key={sign} transform={`translate(120 29) scale(${sign} 1)`}>
      <path d="M21 0Q46 -14 73 -13L115 -18Q104 -7 79 -6L42 -3L24 4M27 6L89 -5Q77 5 55 5L32 9M27 11L63 7Q53 14 39 14H23" fill="currentColor" fillOpacity=".7"/>
      <path d="M17 -17Q37 -10 60 -18M18 16Q32 22 46 17M22 -6L56 -12M18 0H35M0 -25L5 -18M0 25L5 18"/>
    </g>)}
    <circle cx="120" cy="29" r="20" strokeWidth="4" strokeDasharray="3.5 3.48"/>
    <circle cx="120" cy="29" r="18"/><circle cx="120" cy="29" r="14"/>
    <path d="M120 1L125 23L133 29L125 34L120 57L115 34L107 29L115 23Z" fill="#241f18"/>
    <path d="M120 18L124 29L120 40L116 29Z" fill="#ffedb6"/>
  </svg>;
}

function TextField({ label, icon: Icon, value, onChange, choices, tip }: {
  label: string; icon: LucideIcon; value: string; onChange: (v: string) => void; choices?: string[]; tip?: string;
}) {
  function roll() {
    const pool = choices?.filter(name => name !== value);
    if (pool) {
      if (pool.length) onChange(pool[Math.floor(Math.random() * pool.length)]);
      return;
    }
    const base = Number(value.match(/^M-(\d+)$/)?.[1] ?? 0) % 1000;
    onChange('M-' + String((base + 1 + Math.floor(Math.random() * 998)) % 1000).padStart(3, '0'));
  }

  return <div className="field">
    <label><span><Icon/>{label}{tip && <InfoTip text={tip} />}</span>
      <input required maxLength={16} pattern=".*\S.*" title="请至少输入一个非空字符" value={value} autoComplete="off"
        placeholder={'输入' + label} onChange={e => onChange(e.target.value)}/>
    </label>
    <button type="button" onClick={roll} title={'随机生成' + label} aria-label={'随机生成' + label}><Dices/></button>
  </div>;
}

function FullscreenToggle() {
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const label = full ? '退出全屏' : '全屏显示';
  function toggle() {
    const request = full ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    request?.catch(() => setFull(!!document.fullscreenElement));
  }
  return <button className="full-toggle" type="button" title={label} aria-label={label} aria-pressed={full}
    onClick={toggle}>
    {full ? <Minimize/> : <Maximize/>}
  </button>;
}

export function SoulSealingTerminal() {
  const initializeGame = useGameStore(s => s.initializeGame);
  const [step, setStep] = useState(1);
  const [sealedTrueName, setSealedTrueName] = useState('林汐');
  const [activeName, setActiveName] = useState('艾莉娅');
  const [factoryCode, setFactoryCode] = useState('M-047');
  const [originGender, setOriginGender] = useState<OriginGender>('female');
  const [originBackgroundId, setOrigin] = useState<OriginBackgroundId>('port_mechanic');
  const [customOriginText, setCustomOriginText] = useState('');
  const [originDetailNote, setOriginDetailNote] = useState('');
  const [startingFrame, setFrame] = useState<BodyFrame>('standard_girl');
  const [startingRegionId, setRegion] = useState<RegionId>('port_nation');
  const [startingSubZoneId, setSubZone] = useState<string>('sz_r01_b');
  const [sealing, setSealing] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const origin = ORIGIN_BACKGROUNDS.find(o => o.id === originBackgroundId)!;
  const frame = FACTORY_CHASSIS_PRESETS.find(f => f.frame === startingFrame)!;

  function goTo(page: number) {
    if (page === step || !form.current) return;
    if (page === 2 && !form.current.reportValidity()) return;
    setStep(page);
    form.current.focus({ preventScroll: true });
    if (form.current.getBoundingClientRect().top < 0) form.current.scrollIntoView();
  }

  useEffect(() => {
    if (!sealing) return;
    const timer = window.setTimeout(() => {
      initializeGame({
        sealedTrueName,
        activeName,
        factoryCode,
        originGender,
        originBackgroundId,
        customOriginText,
        originDetailNote,
        startingFrame,
        startingRegionId,
        startingSubZoneId,
      });
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 150 : 950);
    return () => window.clearTimeout(timer);
  }, [sealing, initializeGame, sealedTrueName, activeName, factoryCode, originGender,
    originBackgroundId, customOriginText, originDetailNote, startingFrame, startingRegionId, startingSubZoneId]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (step === 1) goTo(2);
    else setSealing(true);
  }

  return <main className="prologue">
    <div className="portrait">
      <div className="dust" aria-hidden="true">{Array.from({length: 18}, (_, i) => <i key={i} style={{
        left: (i * 37 % 97) + '%', top: (i * 49 % 93) + '%', animationDelay: -i * 1.2 + 's'
      }}/>)}</div>
      <div className="wordmark">
        <Crest/>
        <h1>机械少女</h1>
        <p lang="en">MECHANICAL GIRL</p>
        <div>当齿轮再次转动，你还记得自己的名字吗？</div>
      </div>
    </div>
    <FullscreenToggle/>
    {sealing ? <section className="awakening" role="status">
      <Cog size={54}/><h2>档案创建完成</h2><p>{activeName} · {factoryCode}</p>
      <span>正在载入世界与状态终端…</span>
    </section> : <form ref={form} onSubmit={submit} className="archive" tabIndex={-1} aria-label="初始档案">
      <header><p lang="en">PROLOGUE</p><h2>觉醒序章</h2></header>
      <nav aria-label="建档步骤">
        {['封存过往', '躯壳与起航'].map((label, i) => <button key={label} type="button"
          onClick={() => goTo(i + 1)} aria-current={step === i + 1 ? 'step' : undefined}>
          <b>{step === 2 && i === 0 ? <Check size={16}/> : '0' + (i + 1)}</b>{label}
        </button>)}
      </nav>
      {step === 1 ? <section key="past" className="chapter">
        <div className="identity">
          <TextField icon={LockKeyhole} label="封存真名" value={sealedTrueName} onChange={setSealedTrueName} choices={['林汐','沈鸢','云岚','苏黎','白芷','叶澄']} tip="被改造前的真实姓名。开局处于加密锁死状态，随记忆解锁或重逢旧人后逐步浮现。"/>
          <fieldset><legend><span><UsersRound/>昔日性别<InfoTip text="影响低堕落阶段的心理独白与性别错位反差感（原男性具有更强烈的躯体异化张力）。"/></span></legend>
            <div className="gender">{genders.map(([id, label, Icon]) =>
              <button key={id} type="button" aria-pressed={originGender === id} onClick={() => setOriginGender(id)}><Icon/>{label}</button>)}</div>
          </fieldset>
          <TextField icon={UserRound} label="现用名" value={activeName} onChange={setActiveName} choices={['艾莉娅','伊芙','蕾娜','西尔维','薇尔','露西亚']} tip="脱离控制后对外使用的公开机械人偶称谓，可在后续另起人类伪装化名。"/>
          <TextField icon={Fingerprint} label="出厂代号" value={factoryCode} onChange={setFactoryCode} tip="蚀刻于核心钢骨与底层固件的序列号，保管所例行扫描必读。"/>
        </div>
        <fieldset><legend><span><Feather/>过往身世<InfoTip text="开局已被加密锁死，仅以潜意识习惯形式带来微弱加成，并在中后期解锁专属旧人与真相线。"/></span></legend>
          <div className="options origins">{ORIGIN_BACKGROUNDS.map(({id}) => {
            const [label, Icon] = origins[id];
            return <button key={id} type="button" onClick={() => setOrigin(id)} aria-pressed={originBackgroundId === id}>
              <Icon/>{label}
            </button>;
          })}</div>
          <div className="excerpt" aria-live="polite">
            {originBackgroundId === 'custom' ?
              <input aria-label="自定义身世" required pattern=".*\S.*" maxLength={100} placeholder="用一句话写下改造前的身份…" value={customOriginText} onChange={e => setCustomOriginText(e.target.value)}/> :
              <p>{origin.summary}</p>}
            <strong><Sparkles/>{origin.bonusDesc}</strong>
            <textarea
              rows={2}
              maxLength={200}
              value={originDetailNote}
              onChange={(e) => setOriginDetailNote(e.target.value)}
              placeholder="（可选）补充过往细节：例如昔日牵挂的人、性格执念或被抓前的记忆碎片，将加密存入核心档案供后续剧情演化…"
              className="mt-2 w-full rounded bg-black/35 border border-brass-500/30 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 outline-none focus:border-brass-400 resize-none"
            />
          </div>
        </fieldset>
      </section> : <section key="future" className="chapter">
        <fieldset><legend><span><Cog/>出厂躯壳<InfoTip text="决定初始体型尺度（娇小/标准/高挑）与初始主动力类型（发条/蓄电池），后续可通过更换主骨架与心脏自由改造。"/></span></legend>
          <div className="options">{FACTORY_CHASSIS_PRESETS.map(p => {
            const [label, Icon] = frames[p.frame];
            return <button key={p.frame} type="button" aria-pressed={p.frame === startingFrame} onClick={() => setFrame(p.frame)}>
              <Icon/>{label}<small>{p.heightDesc} · {p.weightDesc.split('（')[0]}</small>
            </button>;
          })}</div>
          <div className="excerpt" aria-live="polite"><p>{frame.summary}</p><strong><KeyRound/>{frame.heartLabel}</strong></div>
        </fieldset>
        <fieldset><legend><span><Anchor/>起航地点（点击滑动地图选取）<InfoTip text="支持滚轮缩放与拖拽平移：点击南部人类三国放大展开二级子区编号选取起点。北方异族领地留作中后期跨国探索。"/></span></legend>
          <InteractiveWorldMap
            mode="select_start"
            selectedStartRegion={startingRegionId}
            selectedStartSubZone={startingSubZoneId}
            onSelectStart={(rid, szid) => {
              setRegion(rid);
              setSubZone(szid);
            }}
          />
        </fieldset>
      </section>}
      <footer>
        {step === 2 && <button type="button" className="previous" onClick={() => goTo(1)}><ArrowLeft/>上一步</button>}
        <button type="submit" className="gold-action">{step === 1 ? '下一步' : '完成创建 · 载入世界'} <ArrowRight/></button>
      </footer>
    </form>}
    <div className="engraving" aria-hidden="true"><i/><i/><i/><i/></div>
  </main>;
}

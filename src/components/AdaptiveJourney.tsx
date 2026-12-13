import { useEffect, useState } from 'react';
import type { Initiative, Lang, LearnerSession } from '../types.ts';
import { atharApi } from '../services/api.ts';
import { validatePlan, selectUnits, prioritize, scoreUnits } from '../utils/adaptiveEngine.js';

type Question = {prompt:string; options:string[]; correct:number};
type Unit = {id:string; sourceIndex:number; title:string; goal:string; cards:{title:string;text:string}[]; before:Question; decision:Question; after:Question; feedback:string[]; remedy:string; action:string; lab?:{label:string;resultLabel:string;note:string;min:number;max:number;step:number;initial:number;factor:number}};
type Plan = {title:string;intro:string;profile:{prompt:string;options:{label:string;units:string[]}[]}[];units:Unit[]};
type Props = {initiative:Initiative;lang:Lang;token:string|null;testMode:boolean;refChainId:string|null;onSave:(s:LearnerSession)=>Promise<void>;onBack:()=>void;onClassic:()=>void;onPass:()=>void};
const cached = new Map<string,Plan>();
const pending = new Map<string,Promise<Plan>>();
const primary = 'w-full py-3.5 rounded-2xl bg-emeraldBrand text-obsidian font-extrabold text-sm disabled:opacity-40';
const secondary = 'px-4 py-2 rounded-xl border border-emeraldBrand/30 text-inkLight text-xs font-bold';

async function loadPlan(p:Props):Promise<Plan> {
  const i=p.initiative;
  const signature=JSON.stringify([i.id,p.lang,p.testMode,i.title,i.communityNeedAddressed,i.components]);
  const storageKey='athar-adaptive-v2:'+i.id+':'+p.lang;
  const publicPlan=!p.testMode&&i.status==='published';
  const remember=(raw:unknown)=>{
    const plan=validatePlan(raw,i.components.length) as Plan;
    cached.set(signature,plan);
    if(cached.size>32){const key=cached.keys().next().value;if(key!==undefined)cached.delete(key);}
    if(publicPlan)try{localStorage.setItem(storageKey,JSON.stringify({signature,plan}));}catch{}
    return plan;
  };
  if(cached.has(signature))return cached.get(signature)!;
  if(publicPlan)try{const local=JSON.parse(localStorage.getItem(storageKey)||'null');if(local?.signature===signature)return remember(local.plan);}catch{}
  let task=pending.get(signature);
  if(!task){task=atharApi.adaptivePlan(i.id,p.lang,p.testMode,p.token).then(r=>remember(r.plan)).finally(()=>pending.delete(signature));pending.set(signature,task);}
  return task;
}

function NumericLab({lab,ar}:{lab:NonNullable<Unit['lab']>;ar:boolean}){
  const [v,setV]=useState(lab.initial);
  return <div className="rounded-2xl border border-emeraldBrand/25 bg-obsidian p-5 space-y-3">
    <p className="text-xs font-bold text-emeraldBrand">{ar?'مختبر تفاعلي':'Interactive lab'}</p>
    <label className="block text-sm text-inkLight">{lab.label}: <b>{v}</b>
      <input aria-label={lab.label} type="range" className="block w-full mt-3 accent-emerald-500" min={lab.min} max={lab.max} step={lab.step} value={v} onChange={e=>setV(Number(e.target.value))}/>
    </label>
    <p className="text-2xl font-extrabold text-emeraldBrand">{Number((v*lab.factor).toFixed(3)).toLocaleString()}</p>
    <p className="text-sm text-inkLight">{lab.resultLabel}</p><p className="text-xs text-inkMuted">{lab.note}</p>
  </div>;
}

export function AdaptiveJourney(p:Props){
  const ar=p.lang==='ar', tr=(a:string,b:string)=>ar?a:b;
  const [plan,setPlan]=useState<Plan|null>(null);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const [phase,setPhase]=useState<'welcome'|'profile'|'before'|'learn'|'after'|'result'>('welcome');
  const [index,setIndex]=useState(0);
  const [picks,setPicks]=useState<number[]>([]);
  const [route,setRoute]=useState<Unit[]>([]);
  const [before,setBefore]=useState<Record<string,number>>({});
  const [after,setAfter]=useState<Record<string,number>>({});
  const [decision,setDecision]=useState<number|null>(null);
  const [save,setSave]=useState<'idle'|'saving'|'saved'|'failed'>('idle');
  const [sessionId]=useState(()=> 'sess_'+crypto.randomUUID().replaceAll('-',''));
  useEffect(()=>{let alive=true;setError('');loadPlan(p).then(x=>{if(alive)setPlan(x)}).catch(e=>{if(alive)setError(e instanceof Error?e.message:'Unavailable')});return()=>{alive=false}},[retry]);
  const current=route[index];
  const baseline=scoreUnits(route,before,'before');
  const final=scoreUnits(route,after,'after');
  const complete=async()=>{
    if(final===null||baseline===null||save==='saving'||save==='saved')return;
    setSave('saving');
    const gaps=route.filter(u=>after[u.id]!==u.after.correct).map(u=>u.title);
    try{
      await p.onSave({id:sessionId,createdAt:Date.now(),initiativeId:p.initiative.id,initiativeTitle:p.initiative.title,category:'assessments',score:final,identifiedGap:tr('تقييم قبلي: ','Baseline: ')+baseline+'%; '+tr('تقييم بعدي: ','Post: ')+final+'%. '+(gaps.length?gaps.join(' / '):tr('لا أخطاء في أسئلة التقييم البعدي.','No errors on post-assessment items.')),refChainId:p.refChainId});
      setSave('saved');
    }catch{setSave('failed')}
  };
  useEffect(()=>{if(phase==='result'&&save==='idle')void complete();},[phase,save]);
  const chooseProfile=(choice:number)=>{
    if(!plan)return;
    const next=[...picks,choice];setPicks(next);
    if(next.length===plan.profile.length){
      const ids=selectUnits(plan,next);
      setRoute(ids.map(id=>plan.units.find(u=>u.id===id)!).filter(Boolean));setIndex(0);setPhase('before');
    }else setIndex(index+1);
  };
  const pickTest=(choice:number)=>{
    if(!current)return;
    if(phase==='before'){
      const next={...before,[current.id]:choice};setBefore(next);
      if(index+1===route.length){setRoute(prioritize(route,next));setIndex(0);setPhase('learn');}else setIndex(index+1);
    }else{
      setAfter({...after,[current.id]:choice});
      if(index+1===route.length){setIndex(0);setPhase('result');}else setIndex(index+1);
    }
  };
  const nextLesson=()=>{setDecision(null);if(index+1===route.length){setIndex(0);setPhase('after');}else setIndex(index+1);};
  const options=(values:string[],onChoose:(n:number)=>void,selected:number|null=null,locked=false)=> <div className="space-y-2">{values.map((v,n)=><button key={n} type="button" disabled={locked} onClick={()=>onChoose(n)} className={'w-full text-start p-4 rounded-2xl border font-semibold text-sm transition-all '+(selected===n?'border-emeraldBrand bg-emeraldBrand/15 text-inkLight':'border-emeraldBrand/20 bg-obsidian hover:border-emeraldBrand text-inkLight')}><span className="text-emeraldBrand font-bold me-3">{n+1}.</span>{v}</button>)}</div>;
  const stages=['welcome','profile','before','learn','after','result'];
  const progress= Math.round(stages.indexOf(phase)/5*100);
  return <section lang={p.lang} dir={ar?'rtl':'ltr'} className="view-panel max-w-3xl mx-auto space-y-4">
    <div className="flex flex-wrap justify-between gap-2"><button className={secondary} onClick={p.onBack}>{tr('العودة للمبادرات','Back to initiatives')}</button><button className={secondary} onClick={p.onClassic}>{tr('المحتوى الأصلي','Original content')}</button></div>
    <div className="bg-surface rounded-3xl p-5 sm:p-8 border border-emeraldBrand/25 shadow-card space-y-5">
      <div className="flex justify-between text-xs text-emeraldBrand font-bold"><span>ATHAR / {tr('رحلتك الشخصية','YOUR JOURNEY')}</span><span>{progress}%</span></div>
      <div className="h-2 rounded-full bg-obsidian overflow-hidden"><div className="h-full bg-emeraldBrand transition-all" style={{width:progress+'%'}}/></div>
      {!plan ? <div className="space-y-4"><h2 className="text-xl font-extrabold text-inkLight">{tr('نجهّز تجربتك من الخبرة المعتمدة','Preparing your experience from approved knowledge')}</h2>{error?<><p className="text-sm text-amber-300">{tr('تعذّر تجهيز المسار الشخصي. المحتوى الأصلي متاح.','Personalized plan unavailable. Original content remains available.')}</p><p className="text-xs text-inkMuted">{error}</p><button className={primary} onClick={()=>setRetry(n=>n+1)}>{tr('إعادة المحاولة','Retry')}</button><button className={secondary} onClick={p.onClassic}>{tr('ابدأ المحتوى الأصلي','Open original content')}</button></>:<p role="status" className="text-sm text-inkMuted animate-pulse">{tr('جارٍ تجهيز أنشطة قابلة لإعادة الاستخدام...','Preparing reusable learning activities…')}</p>}</div> :
      phase==='welcome'?<><h1 className="text-2xl sm:text-3xl font-extrabold text-inkLight">{plan.title}</h1><p className="text-sm leading-relaxed text-inkMuted">{plan.intro}</p><p className="text-xs text-emeraldBrand">{tr('من خبرة بشرية معتمدة • بدون حساب شخصي','From approved human experience • No personal account')}</p><button className={primary} onClick={()=>{setPhase('profile');setIndex(0)}}>{tr('ابنِ تجربتي الخاصة','Build my experience')}</button></>:
      phase==='profile'?<><p className="text-xs font-bold text-emeraldBrand">{tr('تحديد احتياجاتك','Your needs')} · {index+1}/{plan.profile.length}</p><h2 className="text-xl font-extrabold text-inkLight">{plan.profile[index].prompt}</h2>{options(plan.profile[index].options.map(o=>o.label),chooseProfile)}</>:
      (phase==='before'||phase==='after')&&current?<><p className="text-xs text-emeraldBrand font-bold">{phase==='before'?tr('اكتشف مستواك','Discover your starting point'):tr('اختبر قدرتك على التطبيق','Apply your knowledge')} · {index+1}/{route.length}</p><h2 className="text-xl text-inkLight font-extrabold">{current[phase].prompt}</h2>{options(current[phase].options,pickTest)}</>:
      phase==='learn'&&current?<><p className="text-xs font-bold text-emeraldBrand">{tr('مسارك المخصص','Your personalized route')} · {index+1}/{route.length}</p><h2 className="text-2xl font-extrabold text-inkLight">{current.title}</h2><p className="text-sm text-inkMuted">{current.goal}</p>{before[current.id]!==current.before.correct&&<div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-sm text-amber-200">{tr('شرح إضافي حسب إجابتك: ','Extra guidance based on your answer: ')}{current.remedy}</div>}{current.cards.map((card,n)=><div key={n} className="p-4 rounded-2xl bg-obsidian space-y-2"><h3 className="font-extrabold text-emeraldBrand">{card.title}</h3><p className="text-sm leading-relaxed text-inkLight whitespace-pre-line">{card.text}</p></div>)}{current.lab&&<NumericLab key={current.id} lab={current.lab} ar={ar}/>}<div className="space-y-3"><p className="text-xs font-bold text-emeraldBrand">{tr('تحدي القرار','Decision challenge')}</p><h3 className="text-lg font-bold text-inkLight">{current.decision.prompt}</h3>{options(current.decision.options,setDecision,decision,decision!==null)}{decision!==null&&<div className="space-y-3"><div className={'p-4 rounded-xl text-sm '+(decision===current.decision.correct?'bg-emeraldBrand/15 text-emeraldBrand':'bg-amber-500/10 text-amber-200')}>{current.feedback[decision]}{decision!==current.decision.correct&&<p className="mt-2">{current.remedy}</p>}</div><button className={primary} onClick={nextLesson}>{tr('تابع رحلتك','Continue your journey')}</button></div>}</div><details className="text-xs text-inkMuted"><summary>{tr('من أين جاءت المعرفة؟','Knowledge source')}</summary><p className="mt-2">{p.initiative.components[current.sourceIndex]?.title}</p></details></>:
      phase==='result'&&baseline!==null&&final!==null?<><h2 className="text-2xl font-extrabold text-inkLight">{tr('أثر تجربتك','Your learning impact')}</h2><div className="grid grid-cols-2 gap-3">{[[tr('قبل','Before'),baseline],[tr('بعد','After'),final]].map(([label,v])=><div key={label} className="bg-obsidian rounded-2xl p-4"><p className="text-xs text-inkMuted">{label}</p><p className="text-3xl font-extrabold text-emeraldBrand">{v}%</p></div>)}</div><p className="text-sm text-inkLight">{tr('فرق نتيجة الاختبار: ','Score change: ')}{final-baseline>0?'+':''}{final-baseline} {tr('نقطة مئوية','percentage points')}</p><p className="text-xs text-inkMuted">{tr('نتيجة أسئلة قصيرة وليست إثباتاً لتغير السلوك الفعلي.','Short assessment results, not proof of real-world behavior change.')}</p><h3 className="text-lg font-bold text-inkLight">{tr('خطتك الشخصية','Your personal action plan')}</h3>{route.map(u=><label key={u.id} className="flex items-start gap-3 bg-obsidian p-4 rounded-xl text-sm text-inkLight"><input type="checkbox" className="mt-1 accent-emerald-500"/><span>{u.action}</span></label>)}<button className={primary} disabled={save==='saving'||save==='saved'} onClick={()=>void complete()}>{save==='saved'?tr('تم حفظ النتيجة','Result saved'):save==='saving'?tr('جارٍ الحفظ','Saving…'):save==='failed'?tr('إعادة حفظ النتيجة','Retry saving result'):tr('احفظ نتيجة تجربتك','Save my result')}</button>{save==='failed'&&<p role="alert" className="text-xs text-amber-300">{tr('لم يتم تأكيد الحفظ.','Save not confirmed.')}</p>}<button className={secondary} onClick={p.onPass}>{tr('مرّر الأثر لشخص آخر','Pass the impact')}</button></>:null}
    </div>
  </section>;
}

import {Room,FollowUp} from '../clinic/Room';
import {useCatalog} from '../clinic/client';
import {Follow} from '../learn/Follow';
import {Home,type Tab} from '../learn/Home';
import {ids,catalog} from '../learn/catalog';
import {Journey} from '../learn/Journey';
import { hasParallelBlueprint, resolveBlueprint } from '../learn/recovery';
import { AdaptiveJourney } from './AdaptiveJourney.tsx';
import type { I18nDict } from '../i18n.ts';
import type { Initiative, Lang, LearnerSession } from '../types.ts';

interface LearnHubProps {
  clinicId:string;returnKey:string;openClinic:(id:string)=>void;
  sessions:LearnerSession[];
  tab:Tab; navigate:(tab:Tab)=>void;
  lang: Lang;
  t: I18nDict;
  canAccessExecutor: boolean;
  authToken: string | null;
  testMode: boolean;
  initiatives: Initiative[];
  activeInitiativeId: string | null;
  activeRefChainId: string | null;
  onOpenPlayer: (id: string) => void;
  onClosePlayer: () => void;
  onOpenPassImpact: (lang: Lang, initiative: Initiative) => void;
  onSaveSession: (session: LearnerSession) => Promise<void>;
  onToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function LearnHub({tab,navigate,sessions,
  lang: siteLang,
  clinicId,returnKey,openClinic,canAccessExecutor,
  authToken,
  testMode,
  initiatives,
  activeInitiativeId,
  activeRefChainId,
  onOpenPlayer,
  onClosePlayer,
  onOpenPassImpact,
  onSaveSession,
}: LearnHubProps) {
  const clinics=useCatalog(testMode,authToken,0,true)
  const published = initiatives.filter(i => i.status === 'published');
  const lesson = clinics.find(c => c.id === clinicId && c.learning);
  // Keep explicit lesson links working for approved open-response activities and in-progress learners.
  // The public shelf lists the canonical initiative only when both share the same source.
  const originalInit = initiatives.find(i => i.id === activeInitiativeId && (i.status === 'published' || canAccessExecutor)) || null;
  const lang = siteLang;
  if(returnKey)return <FollowUp lang={siteLang} receipt={returnKey} exit={onClosePlayer}/>
  if(originalInit?.status==='published'&&!testMode&&new URLSearchParams(location.hash.slice(1)).has('follow'))return <Follow lang={lang} sessions={sessions} initiativeId={originalInit.id} back={onClosePlayer} save={onSaveSession}/>;
  if(lesson && !originalInit)return <Room key={lesson.id+testMode+Boolean(authToken)} learning id={lesson.id} title={lesson.title} lang={siteLang} token={authToken} test={testMode} exit={onClosePlayer} alternative={()=>{
    onClosePlayer();
    if(lesson.sourceId&&(ids.includes(lesson.sourceId)||published.some(i=>i.id===lesson.sourceId)))onOpenPlayer(lesson.sourceId);
  }}/>

  const localIndex=ids.indexOf(activeInitiativeId||'');
  if(localIndex>=0&&!originalInit) {
    const linked = clinics.find(c => c.learning && c.sourceId === activeInitiativeId && c.lang === lang);
    return <Journey key={localIndex} interview={{token:authToken}} plan={catalog(siteLang)[localIndex]}
      lang={siteLang} id={ids[localIndex]} onBack={onClosePlayer} testMode={testMode}
      openLesson={linked ? () => { onClosePlayer(); openClinic(linked.id); } : undefined}/>;
  }
  if (originalInit) return <AdaptiveJourney
    key={originalInit.id + ':' + lang + ':' + testMode}
    initiative={originalInit} lang={lang} token={authToken} testMode={testMode}
    refChainId={activeRefChainId} onSave={onSaveSession} onBack={onClosePlayer}
    onPass={() => onOpenPassImpact(lang, originalInit)} />;

  return <Home invite={{start:openClinic,list:clinics.filter(c=>!c.sourceId||(!ids.includes(c.sourceId)&&!published.some(i=>i.id===c.sourceId))),test:testMode}} key={String(testMode)} lang={siteLang} testMode={testMode} navigate={navigate} tab={tab} open={onOpenPlayer}
    remote={published.map(i=>{
      const resolved=resolveBlueprint(i,siteLang);
      const fixed=resolved?.plan;
      return {
        id:i.id,
        parallel:hasParallelBlueprint(i),
        title:fixed?.title||i.title,
        intro:fixed?.intro||i.communityNeedAddressed,
        lang:fixed?siteLang:i.lang,
      };
    })}/>;
}

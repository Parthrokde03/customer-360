import {CustomerPicker} from './src/components/CustomerPicker';
import {device,useOnline} from './src/utils/device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';

import { Mic, Paperclip, ChevronRight, ArrowLeft, Calendar, Bell } from 'lucide-react-native';
import {Button,Card,TextField,SearchField,Label,Muted,Badge,IconButton,ListGroup,ListRow,EmptyState,SectionHeader,BottomSheet,SegmentedControl,StatusBadge,SentimentChip,Snackbar,ErrorState,confirmDialog,ui} from './src/components/ui';
import {AppHeader,BottomTabBar,AccountInfo,Avatar,DueLabel,AttachmentTile,OfflineBanner,Skeleton,TimelineItem} from './src/components/workspace';
import {formatDate,captureValid} from './src/utils/dates';
import {theme as t} from './src/theme/tokens';
import {router,useLocalSearchParams} from 'expo-router';
import React, {useEffect,useState,useRef,useMemo} from 'react';
import {Alert,AppState,ActivityIndicator,FlatList,KeyboardAvoidingView,Platform,Pressable,RefreshControl,ScrollView,Text,View,Image} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import * as DocumentPicker from 'expo-document-picker';
import {File as LocalFile} from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import {ExpoSpeechRecognitionModule,useSpeechRecognitionEvent} from 'expo-speech-recognition';
import * as Notifications from 'expo-notifications';
import {StatusBar} from 'expo-status-bar';
type Item={id:string;kind:string;title:string;customerId?:string;owner?:string;ownerEmail?:string;date?:string;due?:string;sentiment?:string;status?:string;version?:string;closure?:string;confirmationRequired?:boolean;confirmed?:boolean;description?:string;[key:string]:unknown};
type Session={url:string};
const serviceUrl='https://customer-360-theta.vercel.app';
// Dev-only browser preview with sample data: open the web build with ?demo
const demoMode=__DEV__&&Platform.OS==='web'&&typeof location!=='undefined'&&location.search.includes('demo');

const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const late=(r:Item)=>r.kind==='action'&&r.status!=='Closed'&&!!r.due&&r.due<today();
export default function App(){return <SafeAreaProvider><Workspace /></SafeAreaProvider>;}
function Workspace(){
 const params=useLocalSearchParams<{screen?:string}>();const page=params.screen||'Home';const setPage=(screen:string)=>router.replace({pathname:'/[screen]',params:{screen}});
 const [session,setSession]=useState<Session|null>(null),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[initial,setInitial]=useState(true);
 const [rows,setRows]=useState<Item[]>([]),[member,setMember]=useState<{email:string;name:string;role:string}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[query,setQuery]=useState(''),[selected,setSelected]=useState<Item|null>(null);
 const [edit,setEdit]=useState<Item|null>(null),[title,setTitle]=useState(''),[customerId,setCustomerId]=useState(''),[sentiment,setSentiment]=useState('Neutral'),[date,setDate]=useState(today()),[status,setStatus]=useState('Open'),[notes,setNotes]=useState(''),[listening,setListening]=useState(false),[confirmed,setConfirmed]=useState(false),[alerts,setAlerts]=useState<{id:string;title:string;message:string;record:Item}[]>([]);
 const [customerQuery,setCustomerQuery]=useState('');
 // Set while a newly invited user, signed in with a temporary password, must choose their own.
 const [setup,setSetup]=useState<{url:string;email:string}|null>(null),[newPassword,setNewPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState('');
 useEffect(()=>{if(demoMode){setSession({url:'demo'});setInitial(false);return;}SecureStore.getItemAsync('customer360.session').then(v=>{if(v)setSession(JSON.parse(v));}).catch(()=>{}).finally(()=>setInitial(false));},[]);
 async function request(path:string,body?:unknown,active=session){
  if(!active)throw Error('Please sign in again.');
  let response:Response|undefined;
  // Mobile networks drop briefly; retry reads (never writes) once before giving up.
  for(let attempt=0;!response;attempt++){
   try{response=await fetch(active.url+path,{method:body?'POST':'GET',credentials:'include',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});}
   catch(e){if(body||attempt>=1)throw Error((e as Error).name==='TimeoutError'||(e as Error).name==='AbortError'?'Customer 360 is taking too long to respond. Try again.':'Unable to reach Customer 360. Check your connection and try again.');await new Promise(r=>setTimeout(r,800));}
  }
  if(response.status===401){if(active===session && session)await clearSession();throw Error(session?'Your session expired. Sign in again.':'Check your email and password.');}
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw Error(data?.error||(response.status>=500?'Customer 360 had a problem. Try again in a moment.':'Request failed ('+response.status+').'));
  if(data===null)throw Error('Customer 360 sent an unexpected response. Try again.');
  return data;
 }
 async function refresh(active=session){if(demoMode){setRows(require('./src/dev/demo-data.json'));setMember({email:'priya.sharma@welspun.com',name:'Priya Sharma',role:'relationship_owner'});{const rows=require('./src/dev/demo-data.json') as Item[];const d=today();setAlerts([...rows.filter(r=>r.kind==='action'&&r.status!=='Closed'&&r.due&&r.due<d).slice(0,4).map(r=>({id:'n-overdue-'+r.id,title:'Overdue commitment',message:r.title,record:r})),...rows.filter(r=>r.kind==='feedback'&&r.sentiment==='Critical').slice(0,2).map(r=>({id:'n-critical-'+r.id,title:'Critical feedback',message:r.title,record:r})),...rows.filter(r=>r.kind==='meeting'&&r.status==='Completed').slice(0,2).map(r=>({id:'n-missing-'+r.id,title:'Post-meeting feedback missing',message:r.title,record:r}))]);}return;}setBusy(true);setError('');try{const [data,workspace,notifications]=await Promise.all([request('/api/records',undefined,active),request('/api/workspace',undefined,active),request('/api/notifications',undefined,active)]);setRows(data);setMember(workspace.member);setAlerts(notifications);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 useEffect(()=>{if(session){void refresh();if(!demoMode)void registerPush(session);}},[session]);
 useEffect(()=>{if(!session||demoMode)return;const tap=Notifications.addNotificationResponseReceivedListener(()=>{setSelected(null);setPage('Home');void refresh();});const fg=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});return()=>{tap.remove();fg.remove();};},[session]);
 async function signIn(){
  setBusy(true);setError('');
  try{
   const account=email.trim().toLowerCase();
   const response=await fetch(serviceUrl+'/signin-with-chatgpt',{method:'POST',credentials:'include',headers:{Origin:serviceUrl,'Content-Type':'application/x-www-form-urlencoded'},body:'email='+encodeURIComponent(account)+'&password='+encodeURIComponent(password)});
   if(!response.ok)throw Error('Sign-in is unavailable. Please try again.');
   if(response.url?.includes('login=invalid'))throw Error('Check your email and password.');
   if(response.url?.includes('login=locked'))throw Error('Too many sign-in attempts. Wait 15 minutes and try again.');
   if(response.url?.includes('login=expired'))throw Error('Your temporary password has expired. Ask your administrator for a new one.');
   const next={url:serviceUrl};
   const probe=await fetch(serviceUrl+'/api/workspace',{credentials:'include',signal:AbortSignal.timeout(15000)});
   if(probe.status===403&&(await probe.json().catch(()=>({}))).code==='password-change-required'){setPassword('');setSetup({url:serviceUrl,email:account});return;}
   const workspace=await request('/api/workspace',undefined,next);
   if(workspace.member?.email?.toLowerCase()!==account)throw Error('Check your email and password.');
   await SecureStore.setItemAsync('customer360.session',JSON.stringify(next));
   setPassword('');setPage('Home');setSession(next);
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 async function finishSetup(){
  if(!setup)return;
  if(newPassword.length<12){setError('Use at least 12 characters.');return;}
  if(newPassword!==confirmPassword){setError('The passwords do not match.');return;}
  setBusy(true);setError('');
  try{
   const response=await fetch(setup.url+'/api/account',{method:'POST',credentials:'include',headers:{Origin:setup.url,'Content-Type':'application/json'},body:JSON.stringify({newPassword}),signal:AbortSignal.timeout(15000)});
   const data=await response.json().catch(()=>({}));
   if(response.status===401){setSetup(null);throw Error(data.error||'Your temporary password has expired. Ask your administrator for a new one.');}
   if(!response.ok)throw Error(data.error||'Could not set your password.');
   const next={url:setup.url};
   await SecureStore.setItemAsync('customer360.session',JSON.stringify(next));
   setNewPassword('');setConfirmPassword('');setSetup(null);setPage('Home');setSession(next);
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 async function clearSession(){
  await SecureStore.deleteItemAsync('customer360.session');
  setSession(null);setRows([]);setAlerts([]);setMember(null);setSelected(null);setEdit(null);setPassword('');
  await Notifications.cancelAllScheduledNotificationsAsync();
  await SecureStore.deleteItemAsync('customer360.reminders');
 }
 async function ensurePushChannel(){if(Platform.OS==='android')await Notifications.setNotificationChannelAsync('default',{name:'Customer 360 alerts',importance:Notifications.AndroidImportance.DEFAULT});}
 async function savePushPreference(push:boolean,active:Session,pushToken?:string){const workspace=await request('/api/workspace',undefined,active);const email=workspace.preferences?.channels?.email??true;await request('/api/workspace',{operation:'preferences',data:{...(pushToken?{pushToken}:{}),channels:{email,push}}},active);}
 async function registerPush(active=session,ask=false){
  try{
   if(!active)return;
   const projectId=Constants.expoConfig?.extra?.eas?.projectId??Constants.easConfig?.projectId;
   if(!projectId){console.log('Push registration skipped: no EAS projectId configured.');return;}
   await ensurePushChannel();
   const permission=ask?await Notifications.requestPermissionsAsync():await Notifications.getPermissionsAsync();
   if(permission.status!=='granted')return;
   const {data:pushToken}=await Notifications.getExpoPushTokenAsync({projectId});
   if(!/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/.test(pushToken))return;
   await savePushPreference(true,active,pushToken);
  }catch(e){console.log('Push registration failed',(e as Error).message);}
 }
 async function unregisterPush(active=session){try{if(active)await savePushPreference(false,active);}catch{}}
 async function signOut(){
  try{
   await unregisterPush();
   if(session){
    const response=await fetch(session.url+'/signout-with-chatgpt',{method:'POST',credentials:'include',headers:{Origin:session.url}});
    if(!response.ok)throw Error('Sign-out failed. Please try again.');
   }
   await clearSession();setError('');
  }catch(e){setError((e as Error).message);}
 }
 const [account,setAccount]=useState(false),[actionFilter,setActionFilter]=useState('Open'),[functionFilter,setFunctionFilter]=useState('All');
 const [more,setMore]=useState(false),[dateField,setDateField]=useState(''),[expanded,setExpanded]=useState(''),[toast,setToast]=useState('');
 const [read,setRead]=useState<string[]>([]),[allMeetings,setAllMeetings]=useState(false),[remindersOn,setRemindersOn]=useState(false);
 const [uploading,setUploading]=useState(false),[preview,setPreview]=useState(''),[draftReady,setDraftReady]=useState(false);
 const saving=useRef(false);
 const draftKey=member?'feedback-draft:'+member.email:null;
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),3500);return ()=>clearTimeout(timer);},[toast]);
 useEffect(()=>{if(member){AsyncStorage.getItem('read:'+member.email).then(v=>setRead(v?JSON.parse(v):[]));if(!demoMode)SecureStore.getItemAsync('customer360.reminders').then(v=>setRemindersOn(!!v));}},[member?.email]);
 useEffect(()=>{if(!draftKey||!draftReady||edit?.kind!=='feedback')return;
  void AsyncStorage.setItem(draftKey,JSON.stringify({edit,title,customerId,date,sentiment,notes})).catch(()=>setError('Unable to save the draft on this device.'));
 },[draftKey,draftReady,edit,title,customerId,date,sentiment,notes]);
 async function startCapture(customer?:Item){
  setDraftReady(false);setMore(false);setError('');setCustomerQuery('');
  const raw=draftKey?await AsyncStorage.getItem(draftKey):null;
  if(raw){const d=JSON.parse(raw);if(!customer||!d.customerId||customer.id===d.customerId){setEdit(d.edit);setTitle(d.title);setCustomerId(customer?.id||d.customerId);setDate(d.date);setSentiment(d.sentiment);setNotes(d.notes);setDraftReady(true);return;}
   confirmDialog('Replace saved draft?','A draft for another customer is saved on this phone.','Replace draft',()=>{capture(customer);setDraftReady(true);});return;}
  capture(customer);setDraftReady(true);
 }
 function dismiss(){const close=()=>{setDraftReady(false);if(edit?.kind==='feedback'&&draftKey)void AsyncStorage.removeItem(draftKey);setEdit(null);setError('');};
 if(edit?.kind==='feedback'&&(title||notes||customerId||more))confirmDialog('Discard feedback draft?','Your unsaved feedback will be removed.','Discard',close);else close();}
 function capture(customer?:Item,meeting?:Item){setEdit({id:'',kind:'feedback',title:'',owner:member?.name,ownerEmail:member?.email,...(meeting?{meetingId:meeting.id,meetingType:meeting.type}:{})});setTitle('');setCustomerId(customer?.id||'');setDate(today());setSentiment('Neutral');setNotes('');setCustomerQuery('');}
 function openDiscussion(customerId:string,point?:Item){setPreview('');setPdf('');setEdit(point||{id:'',kind:'discussion',title:'',customerId,status:'Open',date:today(),owner:member?.name,ownerEmail:member?.email});setTitle(point?.title||'');setCustomerId(customerId);setStatus(point?.status||'Open');setNotes('');}
 function openAction(action:Item){setPreview('');setPdf('');setEdit(action);setTitle(action.title);setCustomerId(action.customerId||'');setStatus(action.status||'Open');setNotes(String(action.closure||action.progressNotes||''));setConfirmed(!!action.confirmed);}
 async function save(){if(!edit||saving.current)return;saving.current=true;setBusy(true);setError('');try{if(!title.trim()||!customerId)throw Error('Choose a customer and enter a summary.');if(edit.kind==='action'&&status==='Closed'&&!notes.trim())throw Error('Enter closure remarks.');if(edit.kind==='discussion'&&status!=='Open'&&!String(edit.customerResponse||'').trim()&&!String(edit.decision||'').trim())throw Error('Record the customer response or decision.');const data=edit.kind==='feedback'?{...edit,title,customerId,date,sentiment,description:notes}:edit.kind==='discussion'?{...edit,title,customerId,status,date:edit.date||today()}:{...edit,title,status,progressNotes:notes,closure:status==='Closed'?notes:edit.closure,confirmed};const saved=await request('/api/records',{id:edit.id||undefined,version:edit.version,kind:edit.kind,data});const related=Array.isArray(saved.relatedRecords)?saved.relatedRecords as Item[]:[];setRows(old=>[...old.filter(r=>r.id!==saved.id&&!related.some(a=>a.id===r.id)),saved,...related]);setDraftReady(false);if(edit.kind==='feedback'&&draftKey)await AsyncStorage.removeItem(draftKey);setEdit(null);setToast(edit.kind==='feedback'?'Feedback saved':edit.kind==='discussion'?'Discussion point saved':'Commitment updated');void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);await refresh();}catch(e){setError((e as Error).message);}finally{saving.current=false;setBusy(false);}}
 useSpeechRecognitionEvent('start',()=>setListening(true));useSpeechRecognitionEvent('end',()=>setListening(false));useSpeechRecognitionEvent('error',e=>{setListening(false);if(e.error!=='aborted'&&e.error!=='no-speech')Alert.alert('Voice input unavailable',e.message);});
 useSpeechRecognitionEvent('result',e=>{const text=e.results[0]?.transcript?.trim();if(e.isFinal&&text)setTitle(t=>(t?t.trimEnd()+' ':'')+text);});
 async function toggleVoice(){if(listening){ExpoSpeechRecognitionModule.stop();return;}const perm=await ExpoSpeechRecognitionModule.requestPermissionsAsync();if(!perm.granted){Alert.alert('Microphone permission needed','Allow microphone and speech access to dictate notes.');return;}ExpoSpeechRecognitionModule.start({lang:'en-IN',interimResults:false,continuous:true,addsPunctuation:true});}
 function attach(record:Item){Alert.alert('Attach evidence','Choose a source',[{text:'Take photo',onPress:()=>void upload(record,'camera')},{text:'Photo library',onPress:()=>void upload(record,'library')},{text:'Document (PDF/image)',onPress:()=>void upload(record,'file')},{text:'Cancel',style:'cancel'}]);}
 async function pickFile(source:'camera'|'library'|'file'):Promise<{uri:string;name:string;mimeType?:string;size?:number}|null>{
  if(source==='file'){const r=await DocumentPicker.getDocumentAsync({type:['application/pdf','image/png','image/jpeg'],copyToCacheDirectory:true});return r.canceled?null:r.assets[0];}
  const perm=source==='camera'?await ImagePicker.requestCameraPermissionsAsync():await ImagePicker.requestMediaLibraryPermissionsAsync();if(!perm.granted)throw Error(source==='camera'?'Camera permission was denied.':'Photo library permission was denied.');
  const opts:ImagePicker.ImagePickerOptions={mediaTypes:['images'],quality:0.6,exif:false,base64:true};const r=source==='camera'?await ImagePicker.launchCameraAsync(opts):await ImagePicker.launchImageLibraryAsync(opts);if(r.canceled)return null;
  const asset=r.assets[0];
  if(!asset.base64)throw Error('The photo could not be decoded. Choose a JPEG or PNG file.');
  // The Android image picker compression exporter returns JPEG bytes in its base64 field.
  if(!asset.base64.startsWith('/9j/'))throw Error('The camera did not return a JPEG photo.');
  return {uri:asset.uri,name:'evidence-'+Date.now()+'.jpg',mimeType:'image/jpeg',size:Math.floor(asset.base64.length*3/4)};}
 async function upload(record:Item,source:'camera'|'library'|'file'){
  if(uploading)return;setUploading(true);
  try{
   const picked=await pickFile(source);if(!picked)return;
   if((picked.size||0)>4*1024*1024)throw Error('Choose a file smaller than 4 MB.');
   const suffix=picked.name.toLowerCase().split('.').pop();
   const mime=picked.mimeType?.replace('image/jpg','image/jpeg')||({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',pdf:'application/pdf'} as Record<string,string>)[suffix||''];
   if(!['application/pdf','image/png','image/jpeg'].includes(mime))throw Error('Choose a JPEG, PNG or PDF file.');
   const fd=new FormData();fd.append('recordId',record.id);// Expo's fetch can't send React Native's {uri,name,type} parts ("Unsupported FormDataPart implementation");
   // it accepts any part with bytes(), so read the picked file through expo-file-system.
   const local=new LocalFile(picked.uri);
   fd.append('file',{name:picked.name,type:mime,size:picked.size,bytes:()=>local.bytes()} as unknown as Blob);
   const res=await fetch(session!.url+'/api/files',{method:'POST',credentials:'include',body:fd,signal:AbortSignal.timeout(60000)});
   const evidence=await res.json().catch(()=>({}));if(!res.ok)throw Error(evidence.error||(res.status===413?'Choose a file smaller than 4 MB.':'Upload failed ('+res.status+').'));
   const saved=await request('/api/records',{id:record.id,version:record.version,kind:record.kind,data:{...record,attachments:[...(Array.isArray(record.attachments)?record.attachments:[]),evidence]}});
   setRows(old=>old.map(r=>r.id===saved.id?saved:r));setEdit(old=>old&&old.id===saved.id?{...old,version:saved.version,attachments:saved.attachments}:old);setToast('Evidence attached');
  }catch(e){Alert.alert('Unable to attach',(e as Error).message,[{text:'Cancel'},{text:'Retry',onPress:()=>void upload(record,source)}]);}finally{setUploading(false);}
 }
 async function enableReminders(){try{if(Platform.OS==='android')await Notifications.setNotificationChannelAsync('commitments',{name:'Customer commitments',importance:Notifications.AndroidImportance.DEFAULT});const permission=await Notifications.requestPermissionsAsync();if(permission.status!=='granted')throw Error('Notification permission was not granted.');void registerPush(session,true);const previous=JSON.parse(await SecureStore.getItemAsync('customer360.reminders')||'[]') as string[];for(const id of previous)await Notifications.cancelScheduledNotificationAsync(id);const ids:string[]=[];for(const r of rows.filter(r=>r.kind==='action'&&r.status!=='Closed'&&r.due&&r.ownerEmail===member?.email)){const when=new Date(r.due+'T09:00:00+05:30');if(when.getTime()<=Date.now())continue;ids.push(await Notifications.scheduleNotificationAsync({content:{title:'Customer commitment due',body:'Open Customer 360 to review your pending commitment.',data:{id:r.id}},trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:when,channelId:'commitments'}}));}await SecureStore.setItemAsync('customer360.reminders',JSON.stringify(ids));setRemindersOn(true);Alert.alert('Device reminders enabled',`${ids.length} future commitments scheduled on this device. Refresh reminders after due dates change.`);}catch(e){Alert.alert('Reminders',(e as Error).message);}}
 const customers=rows.filter(r=>r.kind==='customer'),actions=rows.filter(r=>r.kind==='action'),feedback=rows.filter(r=>r.kind==='feedback');
 const customerName=(id?:string)=>customers.find(r=>r.id===id)?.title||'Customer';
 const online=useOnline();const [pdf,setPdf]=useState(''),[pdfPage,setPdfPage]=useState(0),[pdfPages,setPdfPages]=useState(0); async function displayPdf(data:string,index:number){if(!device)throw Error('PDF viewer is unavailable.');const result=await device.renderPdf(data,index);setPdf(data);setPdfPage(index);setPdfPages(result.pages);setPreview(result.uri);}
 const now=today();
 const orderedActions=actions.slice().sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 const open=orderedActions.filter(a=>a.status!=='Closed'),overdue=open.filter(late);
 const meetings=rows.filter(r=>r.kind==='meeting'&&r.status==='Scheduled'&&(r.date||'')>=now).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
 const history=useMemo(()=>rows.filter(r=>r.kind==='feedback'||r.kind==='meeting'||r.kind==='discussion'&&(r.status||'Open')!=='Open').sort((a,b)=>(b.date||'').localeCompare(a.date||'')),[rows]);
 const latest=(id:string)=>feedback.filter(r=>r.customerId===id).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 const recent=customers.slice().sort((a,b)=>(history.find(r=>r.customerId===b.id)?.date||'').localeCompare(history.find(r=>r.customerId===a.id)?.date||''));
 const matching=recent.filter(c=>(functionFilter==='All'||c.function===functionFilter)&&(c.title+' '+(c.function||'')).toLowerCase().includes(query.toLowerCase()));
 const filteredActions=actionFilter==='Overdue'?overdue:actionFilter==='Closed'?orderedActions.filter(r=>r.status==='Closed'):open;
 const next=open[0]||meetings[0];
 const brief=selected?latest(selected.id):[];
 const points=rows.filter(r=>r.kind==='discussion');
 const selPoints=selected?points.filter(d=>d.customerId===selected.id&&(d.status||'Open')==='Open'):[];
 const selAnswered=selected?points.filter(d=>d.customerId===selected.id&&(d.status||'Open')!=='Open').sort((a,b)=>(b.date||'').localeCompare(a.date||'')):[];
 const pointTarget=(d:Item)=>{const m=rows.find(r=>r.id===d.meetingId);if(!m){const n=meetings.find(x=>x.customerId===d.customerId);return n?'Next meeting · '+formatDate(n.date||''):'Next meeting';}return m.status==='Completed'?'Carried forward from '+formatDate(m.date||''):m.title+' · '+formatDate(m.date||'');};
 const offline=/network request failed|offline|failed to fetch/i.test(error);
 function navigate(tab:string){if(tab==='Capture'){void startCapture();return;}setSelected(null);setPage(tab);}
 // Action owners only update assigned actions; the server refuses anything they create.
 const canCapture=member?.role!=='action_owner';
 function showRecord(r:Item){const customer=customers.find(c=>c.id===r.customerId)||null;if(r.kind==='action'){setError('');openAction(r);return;}if(r.kind==='meeting'&&String(r.date||'')<=today()&&r.status!=='Cancelled'&&!rows.some(f=>f.kind==='feedback'&&f.meetingId===r.id)){Alert.alert(r.title,'No feedback has been captured for this meeting yet.',[...(canCapture?[{text:'Capture feedback',onPress:()=>capture(customer||undefined,r)}]:[]),{text:'Open brief',onPress:()=>setSelected(customer)},{text:'Cancel',style:'cancel'}]);return;}setSelected(customer);}
 function customerCard(c:Item){const f=latest(c.id)[0];const openCount=open.filter(r=>r.customerId===c.id).length;const lateCount=open.filter(r=>r.customerId===c.id&&late(r)).length;
  return <Card key={c.id} label={'Open brief for '+c.title} onPress={()=>setSelected(c)}><View style={ui.rowNoWrap}><Avatar name={c.title}/><View style={ui.grow}><Label kind="title" lines={1}>{c.title}</Label><Muted lines={1}>{[String(c.function||''),f?.date?'Last met '+formatDate(f.date):'No feedback yet'].filter(Boolean).join(' · ')}</Muted></View><ChevronRight size={18} color={t.color.textDisabled}/></View>
  {(!!f?.sentiment||openCount>0)&&<View style={[ui.row,{marginTop:t.space.sm,marginLeft:52}]}>{!!f?.sentiment&&<SentimentChip value={f.sentiment}/>}{openCount>0&&<Badge label={openCount+' open'} tone="neutral"/>}{lateCount>0&&<Badge label={lateCount+' overdue'} tone="danger"/>}</View>}</Card>;}
 function actionCard(a:Item){const isLate=late(a);return <Card key={a.id} tone={isLate?'danger':undefined}><Pressable accessibilityRole="button" accessibilityLabel={'Update '+a.title} onPress={()=>showRecord(a)} style={{gap:6}}>{!selected&&<Muted lines={1}>{customerName(a.customerId)}</Muted>}<Label kind="title">{a.title}</Label><View style={[ui.row,{marginTop:2}]}><DueLabel due={a.due||''} today={now} closed={a.status==='Closed'}/><StatusBadge status={a.status||'Open'}/></View></Pressable>
  <View style={[ui.rowNoWrap,{marginTop:t.space.sm,paddingTop:t.space.sm,borderTopWidth:1,borderColor:t.color.border}]}><Avatar name={a.owner||'Unassigned'} size={24}/><View style={ui.grow}><Muted lines={1}>{a.owner||'Unassigned'}</Muted></View><Pressable accessibilityRole="button" accessibilityLabel={'Attach evidence to '+a.title} onPress={()=>attach(a)} hitSlop={8} style={[ui.rowNoWrap,{gap:6}]}><Paperclip size={16} color={t.primary[700]}/><Label kind="callout" color={t.primary[700]}>Evidence</Label></Pressable></View></Card>;}
 const dateTile=(d:string)=>{const v=d?new Date(d+'T12:00:00'):null;return <View style={{width:44,height:48,borderRadius:t.radius.field,backgroundColor:t.primary[50],alignItems:'center',justifyContent:'center'}}><Text style={[t.type.overline,{color:t.primary[700],fontSize:10}]}>{v?v.toLocaleDateString('en-GB',{month:'short'}):''}</Text><Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:18,color:t.color.text,lineHeight:22}}>{v?v.getDate():''}</Text></View>;};
 const meetingRow=(m:Item)=><ListRow key={m.id} left={dateTile(m.date||'')} title={m.title} subtitle={customerName(m.customerId)+(m.time?' · '+String(m.time):'')} onPress={()=>showRecord(m)} label={'Open brief for '+m.title}/>;
 const message=error?<View style={{flexDirection:'row',gap:t.space.sm,padding:t.space.md,borderRadius:t.radius.field,backgroundColor:t.color.danger.bg}}><Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={[t.type.callout,{color:t.color.danger.fg,flex:1}]}>{offline?'Unable to reach Customer 360. Check your connection and try again.':error}</Text></View>:null;
 if(initial)return <SafeAreaView style={[ui.screen,{alignItems:'center',justifyContent:'center'}]}><ActivityIndicator color={t.primary[700]} accessibilityLabel="Loading Customer 360"/></SafeAreaView>;
 if(!session)return <SafeAreaView style={[ui.screen,{backgroundColor:t.primary[900]}]}><StatusBar style="light"/><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1}}>
  <View style={{paddingHorizontal:t.space.screen,paddingTop:t.space.xxl,paddingBottom:t.space.xl,gap:t.space.sm}}>
   <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:30,letterSpacing:-2,color:t.color.surface}}>W<Text style={{fontSize:15,letterSpacing:2.6}}> WELSPUN</Text></Text>
   <Label kind="overline" color={t.primary[200]}>Customer 360°</Label>
   <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:30,lineHeight:36,color:t.color.surface,letterSpacing:-0.6}}>One customer.{'\n'}One memory.{'\n'}<Text style={{color:t.primary[200]}}>One GCC view.</Text></Text>
  </View>
  <View style={{flex:1,backgroundColor:t.color.background,borderTopLeftRadius:t.radius.sheet,borderTopRightRadius:t.radius.sheet,padding:t.space.screen,gap:t.space.lg}}>
   {setup?<>
   <View style={{gap:4}}><Label kind="h1">Set your password</Label><Muted kind="callout">You signed in with a temporary password. Choose your own to continue.</Muted></View>
   {message}
   <TextField label="New password (at least 12 characters)" value={newPassword} onChange={setNewPassword} secure autoComplete="new-password"/>
   <TextField label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} secure autoComplete="new-password" returnKeyType="go" onSubmitEditing={()=>{if(!busy)void finishSetup();}}/>
   <Button title="Set password and continue" loading={busy} disabled={!newPassword||!confirmPassword} onPress={()=>void finishSetup()}/>
   <Button title="Cancel" variant="secondary" onPress={()=>{setSetup(null);setNewPassword('');setConfirmPassword('');setError('');void fetch(setup.url+'/signout-with-chatgpt',{method:'POST',credentials:'include',headers:{Origin:setup.url}}).catch(()=>{});}}/>
   </>:<>
   <View style={{gap:4}}><Label kind="h1">Sign in</Label><Muted kind="callout">Use the work account your administrator set up for you.</Muted></View>
   {message}
   <TextField label="Work email" value={email} onChange={setEmail} keyboardType="email-address" autoComplete="email" autoCapitalize="none" placeholder="name@welspun.com"/>
   <TextField label="Password" value={password} onChange={setPassword} secure autoComplete="current-password" returnKeyType="go" onSubmitEditing={()=>{if(!busy&&email.trim()&&password)void signIn();}}/>
   <Button title="Sign in" loading={busy} disabled={!email.trim()||!password} onPress={()=>void signIn()}/>
   <Text style={[t.type.caption,{color:t.color.textSecondary,textAlign:'center'}]}>New here? Use the temporary password from your invitation email. Forgot your password? Ask your workspace administrator to reset it.</Text>
   </>}
  </View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
 const refreshControl=<RefreshControl refreshing={busy&&!!member} onRefresh={()=>void refresh()} colors={[t.primary[700]]}/>;
 const stamp=new Date();
 const backButton=selected?<IconButton icon={ArrowLeft} label="Back to customers" onPress={()=>{setSelected(null);setPage('Customers');}}/>:undefined;
 const header=<AppHeader title={selected?selected.title:page==='Home'?'Customer 360':page} subtitle={selected?'Customer brief':page==='Home'?'Welspun GCC':undefined} name={member?.name||'Account'} account={()=>setAccount(true)} back={backButton}/>;
 const unread=alerts.filter(a=>!read.includes(a.id)).length;
 const groups=['Critical','Overdue','Due soon','Missing feedback','Confirmation pending'];
 function alertGroup(id:string){if(id.startsWith('n-confirm-'))return groups[4];if(id.startsWith('n-missing-'))return groups[3];if(id.startsWith('n-overdue-'))return groups[1];if(/^n-(due|meeting)-/.test(id))return groups[2];return groups[0];}
 const saveButton=<Button title={edit?.kind==='feedback'?'Save feedback':'Update commitment'} loading={saving.current} disabled={uploading||busy||(edit?.kind==='feedback'&&!captureValid(customerId,title))} onPress={()=>void save()}/>;
 const customerFunctions=[...new Set(customers.map(c=>String(c.function||'')).filter(Boolean))];
 const myOpen=open.filter(a=>customers.some(c=>c.id===a.customerId));
 const selOpen=selected?open.filter(a=>a.customerId===selected.id):[];
 const selHistory=selected?history.filter(r=>r.customerId===selected.id).slice(0,5):[];
 return <SafeAreaView style={ui.screen} edges={['top','left','right']}><StatusBar style="dark"/>{header}{(!online||offline)&&<OfflineBanner/>}
 {!!error&&!edit&&<ErrorState message={offline?'Unable to reach Customer 360.':error} retry={()=>void refresh()}/>}
 {busy&&!member?<Skeleton/>:!selected&&page==='Customers'?<FlatList keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content} refreshControl={refreshControl} data={matching} keyExtractor={c=>c.id} renderItem={({item})=>customerCard(item)}
  ListHeaderComponent={<View style={{gap:t.space.md}}><SearchField label="Search customers" value={query} onChange={setQuery}/>{customerFunctions.length>1&&<SegmentedControl options={['All',...customerFunctions]} value={functionFilter} onChange={setFunctionFilter}/>}<Muted>{matching.length} customer{matching.length===1?'':'s'}</Muted></View>}
  ListEmptyComponent={<EmptyState title={query||functionFilter!=='All'?'No matching customers':'No customers yet'} helper={query||functionFilter!=='All'?'Try a different name or function.':'Customers you can access will appear here.'} action={query||functionFilter!=='All'?<Button title="Clear filters" variant="ghost" full={false} onPress={()=>{setQuery('');setFunctionFilter('All');}}/>:undefined}/>}/>
 :!selected&&page==='Actions'?<FlatList contentContainerStyle={ui.content} data={filteredActions} keyExtractor={r=>r.id} renderItem={({item})=>actionCard(item)} refreshControl={refreshControl}
  ListHeaderComponent={<SegmentedControl options={['Open','Overdue','Closed']} counts={{Open:open.length,Overdue:overdue.length,Closed:actions.length-open.length}} value={actionFilter} onChange={setActionFilter}/>}
  ListEmptyComponent={<EmptyState title={actionFilter==='Overdue'?'Nothing overdue':'No '+actionFilter.toLowerCase()+' commitments'} helper={actionFilter==='Overdue'?'Every commitment is on track.':undefined}/>}/>
 :<ScrollView refreshControl={refreshControl} contentContainerStyle={ui.content}>
 {selected?<>
  <Card><View style={ui.rowNoWrap}><Avatar name={selected.title} size={48}/><View style={ui.grow}><Label kind="callout">{[String(selected.function||''),String(selected.location||'')].filter(Boolean).join(' · ')||'Customer'}</Label><Muted lines={1}>{selected.owner?'Relationship owner: '+selected.owner:'No relationship owner'}</Muted></View>{!!brief[0]?.sentiment&&<SentimentChip value={brief[0].sentiment}/>}</View>
   <View style={[ui.rowNoWrap,{marginTop:t.space.md,gap:t.space.sm}]}>{[[selOpen.length,'Open'],[selOpen.filter(a=>late(a)||a.status==='Delayed').length,'Overdue'],[brief.length,'Logged']].map(([n,l])=><View key={String(l)} style={{flex:1,padding:t.space.sm,borderRadius:t.radius.field,backgroundColor:t.color.surfaceMuted}}><Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:20,color:l==='Overdue'&&Number(n)>0?t.color.danger.fg:t.color.text}}>{n}</Text><Muted>{l}</Muted></View>)}</View></Card>
  {brief.some(r=>r.sentiment)&&<><SectionHeader title="Sentiment trend"/><Card><View style={[ui.row,{gap:6}]}>{brief.filter(r=>r.sentiment).slice(0,5).reverse().map((r,i,arr)=><React.Fragment key={r.id}><SentimentChip value={r.sentiment!}/>{i<arr.length-1&&<ChevronRight size={14} color={t.color.textDisabled}/>}</React.Fragment>)}</View><Muted>Oldest to newest</Muted></Card></>}
  <SectionHeader title="Points to raise" count={selPoints.length||undefined} onSeeAll={canCapture?()=>openDiscussion(selected.id):undefined} seeAllLabel="Add"/>{selPoints.length?<Card>{selPoints.map((d,i)=><Pressable key={d.id} accessibilityRole="button" accessibilityLabel={'Record outcome for '+d.title} onPress={()=>openDiscussion(selected.id,d)} style={({pressed})=>[ui.rowNoWrap,{gap:t.space.sm,paddingVertical:t.space.sm},i>0&&{borderTopWidth:1,borderColor:t.color.border},pressed&&ui.pressed]}><View style={{width:18,height:18,borderRadius:4,borderWidth:2,borderColor:t.primary[600]}}/><View style={ui.grow}><Label kind="callout">{d.title}</Label><Muted lines={1}>{[d.customerRepresentative?'With '+String(d.customerRepresentative):'',pointTarget(d)].filter(Boolean).join(' · ')}</Muted></View><ChevronRight size={16} color={t.color.textDisabled}/></Pressable>)}</Card>:<EmptyState title="Nothing queued to raise" helper={canCapture?'Tap Add to note a topic for the next meeting.':undefined}/>}
  {selAnswered.length>0&&<><SectionHeader title="Customer responses"/><Card>{selAnswered.slice(0,3).map((d,i)=><Pressable key={d.id} accessibilityRole="button" accessibilityLabel={'Open '+d.title} onPress={()=>openDiscussion(selected.id,d)} style={[{gap:2},i>0&&{marginTop:t.space.sm,paddingTop:t.space.sm,borderTopWidth:1,borderColor:t.color.border}]}><Label kind="callout">{d.title}</Label>{!!d.customerResponse&&<Muted>{'Customer: '+String(d.customerResponse)}</Muted>}{!!d.decision&&<Muted>{'Decision: '+String(d.decision)}</Muted>}<Muted>{String(d.status)+' · '+formatDate(d.date||'')}</Muted></Pressable>)}</Card></>}
  <SectionHeader title="Open commitments" count={selOpen.length}/>{selOpen.length?selOpen.map(actionCard):<EmptyState title="No open commitments" helper="Nothing pending with this customer."/>}
  {(['concerns','appreciation'] as const).map(key=>{const items=brief.filter(r=>r[key]).slice(0,3);return items.length?<View key={key} style={{gap:t.space.sm}}><SectionHeader title={key==='appreciation'?'Recent appreciation':'Key concerns'}/><Card tone={key==='concerns'?'warning':undefined}>{items.map((r,i)=><View key={r.id} style={[{gap:2},i>0&&{marginTop:t.space.sm,paddingTop:t.space.sm,borderTopWidth:1,borderColor:t.color.border}]}><Label>{String(r[key])}</Label><Muted>{formatDate(r.date||'')}</Muted></View>)}</Card></View>:null;})}
  <SectionHeader title="Last conversations"/>{selHistory.length?<Card>{selHistory.map((r,i)=><TimelineItem key={r.id} last={i===selHistory.length-1} title={r.kind==='discussion'?'Discussion point · '+String(r.status):String(r.meetingType||r.kind)} date={formatDate(r.date||'')}><Pressable accessibilityRole="button" accessibilityLabel={'Expand '+r.title} onPress={()=>setExpanded(expanded===r.id?'':r.id)}><Label kind="callout">{r.title}</Label>{!!r.customerRepresentative&&<Muted lines={1}>{"From "+String(r.customerRepresentative)}</Muted>}{!!r.customerResponse&&<Muted lines={expanded===r.id?undefined:2}>{'Customer: '+String(r.customerResponse)}</Muted>}{!!r.decision&&<Muted lines={expanded===r.id?undefined:2}>{'Decision: '+String(r.decision)}</Muted>}{!!r.description&&<Text numberOfLines={expanded===r.id?undefined:2} style={[t.type.callout,{color:t.color.textSecondary}]}>{String(r.description)}</Text>}</Pressable>{!!r.sentiment&&<SentimentChip value={r.sentiment}/>}</TimelineItem>)}</Card>:<EmptyState title="No conversations yet"/>}
 </>:page==='Home'?<>
  <View style={{gap:2,marginTop:t.space.xs}}><Muted kind="callout">{stamp.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</Muted><Label kind="display">Good {stamp.getHours()<12?'morning':stamp.getHours()<18?'afternoon':'evening'}{member?.name?', '+member.name.split(' ')[0]:''}</Label></View>
  {canCapture&&<Pressable accessibilityRole="button" accessibilityLabel="Capture feedback" onPress={()=>void startCapture()} style={({pressed})=>[{flexDirection:'row',alignItems:'center',gap:t.space.md,padding:t.space.lg,borderRadius:t.radius.card,backgroundColor:t.primary[700]},pressed&&ui.pressed]}>
   <View style={{width:44,height:44,borderRadius:12,backgroundColor:'rgba(255,255,255,0.16)',alignItems:'center',justifyContent:'center'}}><Mic size={22} color={t.color.surface}/></View>
   <View style={ui.grow}><Text style={[t.type.title,{color:t.color.surface}]}>Capture feedback</Text><Text style={[t.type.caption,{color:t.primary[100]}]}>Type or dictate right after the meeting</Text></View><ChevronRight size={20} color={t.primary[100]}/></Pressable>}
  <View style={[ui.rowNoWrap,{gap:t.space.md}]}>{(['Open','Overdue'] as const).map(v=>{const n=v==='Open'?myOpen.length:overdue.length;const danger=v==='Overdue'&&n>0;return <Pressable key={v} accessibilityRole="button" accessibilityLabel={n+' '+v+' commitments'} onPress={()=>{setActionFilter(v);navigate('Actions');}} style={({pressed})=>[ui.panel,{flex:1},danger&&{backgroundColor:t.color.danger.bg,borderColor:t.color.danger.border},pressed&&ui.pressed]}><Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:28,color:danger?t.color.danger.fg:t.color.text}}>{n}</Text><Label kind="callout" color={danger?t.color.danger.fg:t.color.textSecondary}>{v==='Open'?'Open commitments':'Overdue'}</Label></Pressable>;})}</View>
  <SectionHeader title="Next up"/>{next?<Card tone={late(next)?'danger':undefined} onPress={()=>showRecord(next)} label={(next.kind==='action'?'Update ':'Open brief for ')+next.title}><Muted lines={1}>{customerName(next.customerId)}</Muted><Label kind="title">{next.title}</Label><View style={[ui.row,{marginTop:4}]}><DueLabel due={next.due||next.date||''} today={now}/><Label kind="callout" color={t.primary[700]}>{next.kind==='action'?'Update →':'Open brief →'}</Label></View></Card>:<EmptyState title="You’re all caught up" helper="No pending commitments or meetings."/>}
  <SectionHeader title="Upcoming meetings" count={meetings.length||undefined} onSeeAll={meetings.length>3?()=>setAllMeetings(true):undefined}/>{meetings.length?<ListGroup>{meetings.slice(0,3).map(meetingRow)}</ListGroup>:<EmptyState title="No upcoming meetings"/>}
  <SectionHeader title="Recent customers" onSeeAll={()=>navigate('Customers')}/>{recent.length?<ListGroup>{recent.slice(0,4).map(c=>{const f=latest(c.id)[0];return <ListRow key={c.id} left={<Avatar name={c.title} size={36}/>} title={c.title} subtitle={[f?.sentiment?String(f.sentiment):'',String(c.function||''),f?.date?formatDate(f.date):''].filter(Boolean).join(' · ')} onPress={()=>setSelected(c)}/>;})}</ListGroup>:<EmptyState title="No customers yet"/>}
 </>:<>
  {!alerts.length&&<EmptyState title="You're all caught up" helper="Overdue commitments, upcoming meetings and critical feedback will appear here."/>}
  {groups.map(g=>{const items=alerts.filter(a=>alertGroup(a.id)===g);return items.length?<View key={g} style={{gap:t.space.sm}}><SectionHeader title={g} count={items.length}/><ListGroup>{items.map(a=>{const isRead=read.includes(a.id);return <ListRow key={a.id} left={<View style={{width:8,height:8,borderRadius:4,backgroundColor:isRead?'transparent':t.primary[600]}}/>} titleLines={2} title={String(a.record.title||a.message)} subtitle={[a.title,customerName(a.record.customerId),a.record.due?'due '+formatDate(String(a.record.due)):a.record.date?formatDate(String(a.record.date)):''].filter(Boolean).join(' · ')} onPress={()=>{const ids=[...new Set([...read,a.id])];setRead(ids);void AsyncStorage.setItem('read:'+member?.email,JSON.stringify(ids));showRecord(a.record);}}/>;})}</ListGroup></View>:null;})}
 </>}
 </ScrollView>}
 {!!selected&&<View style={ui.footer}><Button title="Capture this conversation" icon={Mic} onPress={()=>void startCapture(selected)}/></View>}
 {!!toast&&<Snackbar message={toast}/>}
 <SafeAreaView edges={['bottom']} style={{backgroundColor:t.color.surface}}><BottomTabBar page={selected?'Customers':page} change={navigate} count={unread} canCapture={canCapture}/></SafeAreaView>
 <BottomSheet visible={account} title="Account" close={()=>setAccount(false)}><AccountInfo name={member?.name||''} role={member?.role||''} email={member?.email||''} version={Constants.expoConfig?.version||''}
  reminders={<ListGroup><ListRow left={<Bell size={20} color={t.primary[700]}/>} title="Reminders" subtitle={remindersOn?'On for this phone':'Off'} right={<Button title={remindersOn?'Turn off':'Turn on'} small full={false} variant={remindersOn?'outline':'secondary'} onPress={async()=>{if(remindersOn){await Notifications.cancelAllScheduledNotificationsAsync();await SecureStore.deleteItemAsync('customer360.reminders');setRemindersOn(false);}else await enableReminders();}}/>}/></ListGroup>}
  logout={()=>confirmDialog('Sign out of Customer 360?','','Sign out',()=>{setAccount(false);void signOut();})}/></BottomSheet>
 <BottomSheet visible={allMeetings} title="Upcoming meetings" close={()=>setAllMeetings(false)}><ListGroup>{meetings.map(m=><ListRow key={m.id} left={dateTile(m.date||'')} title={m.title} subtitle={customerName(m.customerId)} onPress={()=>{setAllMeetings(false);showRecord(m);}}/>)}</ListGroup></BottomSheet>
 <BottomSheet visible={!!edit} title={edit?.kind==='feedback'?'Capture feedback':edit?.kind==='discussion'?(edit.id?'Discussion point':'Add discussion point'):'Update commitment'} close={dismiss} footer={saveButton}>
 {message}{edit?.kind==='discussion'?<>
 <Muted>{customerName(customerId)}</Muted>
 <TextField label="Point to raise" required value={title} onChange={setTitle} multiline placeholder="Topic or issue for the next meeting"/>
 <TextField label="Contact person (optional)" value={String(edit.customerRepresentative||'')} onChange={v=>setEdit(e=>e?{...e,customerRepresentative:v}:e)} autoCapitalize="words"/>
 <View style={{gap:6}}><Label kind="callout" color={t.color.textSecondary}>Status</Label><SegmentedControl wrap options={['Open','Discussed','Closed']} value={status} onChange={v=>{setStatus(v);void Haptics.selectionAsync();}}/></View>
 {status!=='Open'&&<>
 <TextField label="Customer response" value={String(edit.customerResponse||'')} onChange={v=>setEdit(e=>e?{...e,customerResponse:v}:e)} multiline/>
 <TextField label="Decision taken" value={String(edit.decision||'')} onChange={v=>setEdit(e=>e?{...e,decision:v}:e)} multiline/>
 {rows.some(r=>r.id===edit.id+':action')?<Muted>A follow-up action is already tracked under Actions.</Muted>:<>
 <TextField label="Follow-up action owner (optional)" value={String(edit.actionOwnerName||'')} onChange={v=>setEdit(e=>e?{...e,actionOwnerName:v}:e)} autoCapitalize="words" placeholder="Type a name"/>
 {!!String(edit.actionOwnerName||'').trim()&&<Pressable accessibilityRole="button" accessibilityLabel="Choose expected closure date" onPress={()=>setDateField('actionDue')} style={[ui.field,{minHeight:t.touch.min,gap:t.space.sm}]}><Calendar size={18} color={t.color.textSecondary}/><View style={ui.grow}><Muted>Expected closure date</Muted><Label kind="callout">{formatDate(String(edit.actionDue||''))||'Choose date'}</Label></View></Pressable>}
 {!!dateField&&<DateTimePicker value={new Date(String(edit.actionDue||now)+'T12:00:00')} mode="date" onChange={(e,d)=>{setDateField('');if(e.type==='set'&&d)setEdit(x=>x?{...x,actionDue:d.toLocaleDateString('en-CA')}:x);}}/>}</>}</>}
 </>:edit?.kind==='feedback'?<>
 <CustomerPicker customers={recent} selected={customerId} select={setCustomerId} query={customerQuery} search={setCustomerQuery}/>
 <TextField label="Customer representative" value={String(edit.customerRepresentative||'')} onChange={v=>setEdit(e=>e?{...e,customerRepresentative:v}:e)} autoCapitalize="words" placeholder="Who gave this feedback?"/>
 <View style={{gap:6}}><TextField label="What was discussed?" required value={title} onChange={setTitle} multiline placeholder="Key takeaways, concerns and what happens next"/>
  <Pressable accessibilityRole="button" accessibilityLabel={listening?'Stop listening':'Dictate summary'} onPress={()=>void toggleVoice()} style={({pressed})=>[{flexDirection:'row',alignItems:'center',gap:t.space.sm,alignSelf:'flex-start',paddingHorizontal:t.space.md,height:40,borderRadius:t.radius.chip,backgroundColor:listening?t.color.danger.bg:t.primary[50]},pressed&&ui.pressed]}><Mic size={18} color={listening?t.color.danger.fg:t.primary[700]}/><Label kind="callout" color={listening?t.color.danger.fg:t.primary[700]}>{listening?'Listening… tap to stop':'Dictate'}</Label></Pressable></View>
 <View style={{gap:6}}><Label kind="callout" color={t.color.textSecondary}>Overall sentiment</Label><View style={[ui.row,{gap:t.space.sm}]}>{['Positive','Neutral','Concerned','Critical'].map(v=>{const on=sentiment===v;const tone=t.color[({Positive:'success',Neutral:'neutral',Concerned:'warning',Critical:'danger'} as const)[v as 'Positive']];return <Pressable key={v} accessibilityRole="radio" accessibilityLabel={v} accessibilityState={{checked:on}} onPress={()=>setSentiment(v)} style={[ui.chip,{backgroundColor:on?tone.bg:t.color.surface,borderColor:on?tone.fg:t.color.border}]}><Label kind="callout" color={on?tone.fg:t.color.text}>{v}</Label></Pressable>;})}</View></View>
 <Pressable accessibilityRole="button" accessibilityLabel="Change meeting date" onPress={()=>setDateField('date')} style={[ui.field,{minHeight:t.touch.min,gap:t.space.sm}]}><Calendar size={18} color={t.color.textSecondary}/><View style={ui.grow}><Muted>Meeting date</Muted><Label kind="callout">{formatDate(date)}</Label></View><ChevronRight size={18} color={t.color.textDisabled}/></Pressable>
 <Pressable accessibilityRole="button" accessibilityLabel={more?'Hide details':'Add more details'} onPress={()=>setMore(!more)} style={[ui.rowNoWrap,{paddingVertical:t.space.sm}]}><View style={ui.grow}><Label kind="callout" color={t.primary[700]}>{more?'Hide details':'Add details & follow-up action'}</Label><Muted>Optional · meeting type, participants, concerns</Muted></View><ChevronRight size={18} color={t.primary[700]} style={{transform:[{rotate:more?'90deg':'0deg'}]}}/></Pressable>{more&&<>
 {['meetingType','participants','concerns'].map((k,i)=><TextField key={k} label={['Meeting type','Participants (comma separated)','Concerns'][i]} value={String(edit[k]||'')} onChange={v=>setEdit({...edit,[k]:k==='participants'?v.split(','):v})}/>)}
 <Pressable accessibilityRole="switch" accessibilityState={{checked:!!edit.requiresAction}} onPress={()=>setEdit({...edit,requiresAction:!edit.requiresAction})} style={[ui.panel,{flexDirection:'row',alignItems:'center',gap:t.space.md}]}><View style={ui.grow}><Label kind="callout">Create a follow-up action</Label><Muted>Tracked in Actions until closed</Muted></View><View style={{width:40,height:24,borderRadius:12,padding:3,backgroundColor:edit.requiresAction?t.primary[700]:t.color.borderStrong}}><View style={{width:18,height:18,borderRadius:9,backgroundColor:t.color.surface,alignSelf:edit.requiresAction?'flex-end':'flex-start'}}/></View></Pressable>
 {!!edit.requiresAction&&<><TextField label="Action description" required value={String(edit.actionDescription||'')} onChange={v=>setEdit({...edit,actionDescription:v})}/><TextField label="Action owner" required value={String(edit.actionOwnerName||'')} onChange={v=>setEdit({...edit,actionOwnerName:v})} autoCapitalize="words" placeholder="Type a name"/><Pressable accessibilityRole="button" accessibilityLabel="Choose action due date" onPress={()=>setDateField('actionDue')} style={[ui.field,{minHeight:t.touch.min,gap:t.space.sm}]}><Calendar size={18} color={t.color.textSecondary}/><View style={ui.grow}><Muted>Action due date</Muted><Label kind="callout">{formatDate(String(edit.actionDue||''))||'Choose date'}</Label></View></Pressable></>}
 <TextField label="Additional context" value={notes} onChange={setNotes} multiline/></>}
 {!!dateField&&<DateTimePicker value={new Date((dateField==='date'?date:String(edit.actionDue||now))+'T12:00:00')} mode="date" onChange={(e,d)=>{const target=dateField;setDateField('');if(e.type==='set'&&d){const value=d.toLocaleDateString('en-CA');if(target==='date')setDate(value);else setEdit({...edit,actionDue:value});}}}/>}</>:edit?<>
 <Card><Muted>{customerName(edit.customerId)}</Muted><Label kind="title">{title}</Label><View style={[ui.row,{marginTop:4}]}><DueLabel due={String(edit.due||'')} today={now} closed={status==='Closed'}/></View></Card>
 <View style={{gap:6}}><Label kind="callout" color={t.color.textSecondary}>Status</Label><SegmentedControl wrap options={['Open','In Progress','Delayed','Closed']} value={status} onChange={v=>{setStatus(v);void Haptics.selectionAsync();}}/></View>
 <TextField label={status==='Closed'?'Closure remarks (required)':'Progress notes'} value={notes} onChange={setNotes} multiline placeholder={status==='Closed'?'What was done and how the customer was informed':'What changed since the last update'}/>
 {!!edit.confirmationRequired&&<Pressable accessibilityRole="switch" accessibilityState={{checked:confirmed}} onPress={()=>setConfirmed(!confirmed)} style={[ui.panel,{flexDirection:'row',alignItems:'center',gap:t.space.md}]}><View style={ui.grow}><Label kind="callout">Customer confirmed closure</Label><Muted>Required before this commitment can close</Muted></View><View style={{width:40,height:24,borderRadius:12,padding:3,backgroundColor:confirmed?t.primary[700]:t.color.borderStrong}}><View style={{width:18,height:18,borderRadius:9,backgroundColor:t.color.surface,alignSelf:confirmed?'flex-end':'flex-start'}}/></View></Pressable>}
 <SectionHeader title="Evidence" count={Array.isArray(edit.attachments)?edit.attachments.length:0}/>{Array.isArray(edit.attachments)&&edit.attachments.map(f=><AttachmentTile key={f.id} name={f.name} size={f.size} status="Attached" open={async()=>{try{const response=await fetch(session.url+'/api/files?id='+encodeURIComponent(f.id),{credentials:'include',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Unable to open this attachment.');const reader=new FileReader();reader.onload=()=>{const uri=String(reader.result);if(f.type==='application/pdf')void displayPdf(uri.slice(uri.indexOf(',')+1),0).catch(()=>setError('This PDF could not be opened.'));else{setPdf('');setPreview(uri);}};reader.readAsDataURL(await response.blob());}catch(e){setError((e as Error).message);}}}/>)}
 <Button title={uploading?'Uploading…':'Add photo or file'} loading={uploading} variant="outline" icon={Paperclip} onPress={()=>attach(edit)}/>
 {!!preview&&<Card><Image accessibilityLabel="Evidence preview" source={{uri:preview}} style={{width:'100%',height:t.touch.capture*4,borderRadius:t.radius.field}} resizeMode="contain"/>{!!pdf&&<View style={ui.rowNoWrap}><Button title="Previous" small full={false} variant="outline" disabled={!pdfPage} onPress={()=>void displayPdf(pdf,pdfPage-1)}/><View style={ui.grow}><Muted>Page {pdfPage+1} of {pdfPages}</Muted></View><Button title="Next" small full={false} variant="outline" disabled={pdfPage+1>=pdfPages} onPress={()=>void displayPdf(pdf,pdfPage+1)}/></View>}<Button title="Close preview" variant="ghost" onPress={()=>setPreview('')}/></Card>}</>:null}
 </BottomSheet></SafeAreaView>;
}

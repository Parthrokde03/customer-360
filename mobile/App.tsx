import {CustomerPicker} from './src/components/CustomerPicker';
import {device,useOnline} from './src/utils/device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';

import { Mic, Paperclip, ChevronRight } from 'lucide-react-native';
import {Button,Card,TextField,SearchField,Label,EmptyState,SectionHeader,BottomSheet,SegmentedControl,StatusBadge,SentimentChip,Snackbar,ErrorState,confirmDialog,ui} from './src/components/ui';
import {AppHeader,BottomTabBar,AccountInfo,Avatar,DueLabel,AttachmentTile,OfflineBanner,Skeleton,TimelineItem} from './src/components/workspace';
import {formatDate,captureValid} from './src/utils/dates';
import {theme as t} from './src/theme/tokens';
import {router,useLocalSearchParams} from 'expo-router';
import React, {useEffect,useState,useRef,useMemo} from 'react';
import {Alert,ActivityIndicator,FlatList,KeyboardAvoidingView,Platform,Pressable,RefreshControl,ScrollView,Text,View,Image} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import {ExpoSpeechRecognitionModule,useSpeechRecognitionEvent} from 'expo-speech-recognition';
import * as Notifications from 'expo-notifications';
import {StatusBar} from 'expo-status-bar';
type Item={id:string;kind:string;title:string;customerId?:string;owner?:string;ownerEmail?:string;date?:string;due?:string;sentiment?:string;status?:string;version?:string;closure?:string;confirmationRequired?:boolean;confirmed?:boolean;description?:string;[key:string]:unknown};
type Session={url:string;token?:string};
const serviceUrl='https://customer-360-theta.vercel.app';
function authHeaders(active:Session):Record<string,string>{return active.token?{Authorization:'Bearer '+active.token}:{};}
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const late=(r:Item)=>r.kind==='action'&&r.status!=='Closed'&&!!r.due&&r.due<today();
export default function App(){return <SafeAreaProvider><Workspace /></SafeAreaProvider>;}
function Workspace(){
 const params=useLocalSearchParams<{screen?:string}>();const page=params.screen||'Home';const setPage=(screen:string)=>router.replace({pathname:'/[screen]',params:{screen}});
 const [session,setSession]=useState<Session|null>(null),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[initial,setInitial]=useState(true);
 const [rows,setRows]=useState<Item[]>([]),[member,setMember]=useState<{email:string;name:string;role:string}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[query,setQuery]=useState(''),[selected,setSelected]=useState<Item|null>(null);
 const [edit,setEdit]=useState<Item|null>(null),[title,setTitle]=useState(''),[customerId,setCustomerId]=useState(''),[sentiment,setSentiment]=useState('Neutral'),[date,setDate]=useState(today()),[status,setStatus]=useState('Open'),[notes,setNotes]=useState(''),[listening,setListening]=useState(false),[confirmed,setConfirmed]=useState(false),[alerts,setAlerts]=useState<{id:string;title:string;message:string;record:Item}[]>([]);
 const [customerQuery,setCustomerQuery]=useState('');
 useEffect(()=>{SecureStore.getItemAsync('customer360.session').then(v=>{if(v)setSession(JSON.parse(v));}).finally(()=>setInitial(false));},[]);
 async function request(path:string,body?:unknown,active=session){if(!active)throw Error('Connect your device first.');const response=await fetch(active.url+path,{method:body?'POST':'GET',credentials:'include',headers:{...authHeaders(active),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});if(response.status===401){if(active===session && session)await clearSession();throw Error(session?'Your session expired. Sign in again.':'Check your email and password.');}const data=await response.json();if(!response.ok)throw Error(data.error||'Request failed');return data;}
 async function refresh(active=session){setBusy(true);setError('');try{const [data,workspace,notifications]=await Promise.all([request('/api/records',undefined,active),request('/api/workspace',undefined,active),request('/api/notifications',undefined,active)]);setRows(data);setMember(workspace.member);setAlerts(notifications);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 useEffect(()=>{if(session){void refresh();void registerPush(session);}},[session]);
 async function signIn(){
  setBusy(true);setError('');
  try{
   const account=email.trim().toLowerCase();
   const response=await fetch(serviceUrl+'/signin-with-chatgpt',{method:'POST',credentials:'include',headers:{Origin:serviceUrl,'Content-Type':'application/x-www-form-urlencoded'},body:'email='+encodeURIComponent(account)+'&password='+encodeURIComponent(password)});
   if(!response.ok)throw Error('Sign-in is unavailable. Please try again.');
   if(response.url?.includes('login=invalid'))throw Error('Check your email and password.');
   const next={url:serviceUrl};
   const workspace=await request('/api/workspace',undefined,next);
   if(workspace.member?.email?.toLowerCase()!==account)throw Error('Check your email and password.');
   await SecureStore.setItemAsync('customer360.session',JSON.stringify(next));
   setPassword('');setPage('Home');setSession(next);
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
   if(session&&!session.token){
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
 useEffect(()=>{if(member){AsyncStorage.getItem('read:'+member.email).then(v=>setRead(v?JSON.parse(v):[]));SecureStore.getItemAsync('customer360.reminders').then(v=>setRemindersOn(!!v));}},[member?.email]);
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
 function capture(customer?:Item){setEdit({id:'',kind:'feedback',title:'',owner:member?.name,ownerEmail:member?.email});setTitle('');setCustomerId(customer?.id||'');setDate(today());setSentiment('Neutral');setNotes('');setCustomerQuery('');}
 function openAction(action:Item){setPreview('');setPdf('');setEdit(action);setTitle(action.title);setCustomerId(action.customerId||'');setStatus(action.status||'Open');setNotes(String(action.closure||action.progressNotes||''));setConfirmed(!!action.confirmed);}
 async function save(){if(!edit||saving.current)return;saving.current=true;setBusy(true);setError('');try{if(!title.trim()||!customerId)throw Error('Choose a customer and enter a summary.');if(edit.kind==='action'&&status==='Closed'&&!notes.trim())throw Error('Enter closure remarks.');const data=edit.kind==='feedback'?{...edit,title,customerId,date,sentiment,description:notes}:{...edit,title,status,progressNotes:notes,closure:status==='Closed'?notes:edit.closure,confirmed};const saved=await request('/api/records',{id:edit.id||undefined,version:edit.version,kind:edit.kind,data});setRows(old=>[...old.filter(r=>r.id!==saved.id),saved]);setDraftReady(false);if(edit.kind==='feedback'&&draftKey)await AsyncStorage.removeItem(draftKey);setEdit(null);setToast(edit.kind==='feedback'?'Feedback saved':'Commitment updated');void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);await refresh();}catch(e){setError((e as Error).message);}finally{saving.current=false;setBusy(false);}}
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
  return {uri:'data:image/jpeg;base64,'+asset.base64,name:'evidence-'+Date.now()+'.jpg',mimeType:'image/jpeg',size:Math.floor(asset.base64.length*3/4)};}
 async function upload(record:Item,source:'camera'|'library'|'file'){
  if(uploading)return;setUploading(true);
  try{
   const picked=await pickFile(source);if(!picked)return;
   if((picked.size||0)>4*1024*1024)throw Error('Choose a file smaller than 4 MB.');
   const suffix=picked.name.toLowerCase().split('.').pop();
   const mime=picked.mimeType?.replace('image/jpg','image/jpeg')||({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',pdf:'application/pdf'} as Record<string,string>)[suffix||''];
   if(!['application/pdf','image/png','image/jpeg'].includes(mime))throw Error('Choose a JPEG, PNG or PDF file.');
   const fd=new FormData();fd.append('recordId',record.id);fd.append('file',{uri:picked.uri,name:picked.name,type:mime} as unknown as Blob);
   const res=await fetch(session!.url+'/api/files',{method:'POST',credentials:'include',headers:authHeaders(session!),body:fd,signal:AbortSignal.timeout(15000)});
   const evidence=await res.json();if(!res.ok)throw Error(evidence.error||'Upload failed.');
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
 const history=useMemo(()=>rows.filter(r=>r.kind==='feedback'||r.kind==='meeting').sort((a,b)=>(b.date||'').localeCompare(a.date||'')),[rows]);
 const latest=(id:string)=>feedback.filter(r=>r.customerId===id).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 const recent=customers.slice().sort((a,b)=>(history.find(r=>r.customerId===b.id)?.date||'').localeCompare(history.find(r=>r.customerId===a.id)?.date||''));
 const matching=recent.filter(c=>(functionFilter==='All'||c.function===functionFilter)&&(c.title+' '+(c.function||'')).toLowerCase().includes(query.toLowerCase()));
 const filteredActions=actionFilter==='Overdue'?overdue:actionFilter==='Closed'?orderedActions.filter(r=>r.status==='Closed'):open;
 const next=open[0]||meetings[0];
 const brief=selected?latest(selected.id):[];
 const offline=/network request failed|offline|failed to fetch/i.test(error);
 function navigate(tab:string){if(tab==='Capture'){void startCapture();return;}setSelected(null);setPage(tab);}
 function showRecord(r:Item){if(r.kind==='action'){setError('');openAction(r);}else setSelected(customers.find(c=>c.id===r.customerId)||null);}
 function customerCard(c:Item){const f=latest(c.id)[0];return <Card key={c.id} label={c.title} onPress={()=>setSelected(c)}><Avatar name={c.title}/><Label kind="title">{c.title}</Label><Label kind="caption">{String(c.function||'Customer')}</Label>{f?.sentiment&&<SentimentChip value={f.sentiment}/>}<Label kind="caption">{open.filter(r=>r.customerId===c.id).length} open commitments · {f?.date?formatDate(f.date):'No feedback yet'}</Label></Card>;}
 function actionCard(a:Item){return <Card key={a.id}><Pressable accessibilityRole="button" accessibilityLabel={'Update '+a.title} onPress={()=>showRecord(a)} style={ui.stack}><Label kind="caption">{customerName(a.customerId)}</Label><Label kind="title">{a.title}</Label><DueLabel due={a.due||''} today={now} closed={a.status==='Closed'}/><View style={ui.row}><StatusBadge status={a.status||'Open'}/><Avatar name={a.owner||'Unassigned'}/><Label kind="caption">{a.owner||'Unassigned'}</Label></View></Pressable><View style={ui.row}><Button title="Attach evidence" variant="ghost" icon={Paperclip} small onPress={()=>attach(a)}/></View></Card>;}
 const meetingCard=(m:Item)=><Card key={m.id} onPress={()=>showRecord(m)} label={'Open brief for '+m.title}><Label kind="title">{m.title}</Label><Label>{customerName(m.customerId)} · {formatDate(m.date||'')}</Label></Card>;
 const message=error?<Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{color:t.color.danger.fg}}>{offline?'Unable to reach Customer 360. Check your connection and try again.':error}</Text>:null;
 if(initial)return <SafeAreaView style={ui.screen}><ActivityIndicator accessibilityLabel="Loading Customer 360"/></SafeAreaView>;
 if(!session)return <SafeAreaView style={ui.screen}><StatusBar style="dark"/><KeyboardAvoidingView style={ui.screen} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content}><Label kind="overline">Welspun GCC</Label><Label kind="display">Customer 360°</Label><Card><Label kind="title">Sign in to Customer 360</Label><TextField label="Work email" value={email} onChange={setEmail} keyboardType="email-address" autoComplete="email" autoCapitalize="none"/><TextField label="Password" value={password} onChange={setPassword} secure autoComplete="current-password" returnKeyType="go" onSubmitEditing={()=>{if(!busy&&email.trim()&&password)void signIn();}}/>{message}<Button title="Sign in" loading={busy} disabled={!email.trim()||!password} onPress={()=>void signIn()}/></Card></ScrollView></KeyboardAvoidingView></SafeAreaView>;
 const refreshControl=<RefreshControl refreshing={busy} onRefresh={()=>void refresh()}/>;
 const stamp=new Date();
 const header=<AppHeader title={selected?selected.title:page} name={member?.name||'Account'} account={()=>setAccount(true)}/>;
 const unread=alerts.filter(a=>!read.includes(a.id)).length;
 const groups=['Critical','Overdue','Due soon','Missing feedback','Confirmation pending'];
 function alertGroup(id:string){if(id.startsWith('n-confirm-'))return groups[4];if(id.startsWith('n-missing-'))return groups[3];if(id.startsWith('n-overdue-'))return groups[1];if(/^n-(due|meeting)-/.test(id))return groups[2];return groups[0];}
 const saveButton=<Button title={edit?.kind==='feedback'?'Save feedback':'Update commitment'} loading={saving.current} disabled={uploading||busy||(edit?.kind==='feedback'&&!captureValid(customerId,title))} onPress={()=>void save()}/>;
 return <SafeAreaView style={ui.screen}><StatusBar style="dark"/>{header}{(!online||offline)&&<OfflineBanner/>}{!!toast&&<Snackbar message={toast}/>}
 {error&&!edit&&<ErrorState message={error} retry={()=>void refresh()}/>}
 {busy&&!member?<Skeleton/>:!selected&&page==='Customers'?<FlatList keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content} refreshControl={refreshControl} data={matching} keyExtractor={c=>c.id} renderItem={({item})=>customerCard(item)} ListHeaderComponent={<View style={ui.stack}><SearchField label="Search customers" value={query} onChange={setQuery}/><SegmentedControl options={['All',...new Set(customers.map(c=>String(c.function||'')).filter(Boolean))]} value={functionFilter} onChange={setFunctionFilter}/></View>} ListEmptyComponent={<EmptyState title={query||functionFilter!=='All'?'No matching customers':'No customers yet'} helper="Customers visible to your account appear here." action={<Button title="Clear filters" variant="ghost" onPress={()=>{setQuery('');setFunctionFilter('All');}}/>}/>}/>:!selected&&page==='Actions'?<FlatList contentContainerStyle={ui.content} data={filteredActions} keyExtractor={r=>r.id} renderItem={({item})=>actionCard(item)} refreshControl={refreshControl} ListHeaderComponent={<SegmentedControl options={['Open','Overdue','Closed']} value={actionFilter} onChange={setActionFilter}/>} ListEmptyComponent={<EmptyState title={'No '+actionFilter.toLowerCase()+' commitments'}/>}/>:<ScrollView refreshControl={refreshControl} contentContainerStyle={ui.content}>
 {selected?<><Button title="Back to customers" variant="ghost" onPress={()=>{setSelected(null);setPage('Customers');}}/><Label>{String(selected.function||'Customer')} · {selected.owner||'No relationship owner'}</Label>
 <SectionHeader title="Before you walk in"/><Card>{brief[0]?.sentiment?<SentimentChip value={brief[0].sentiment}/>:<Label>No sentiment recorded</Label>}<Label kind="caption">Recent sentiment · oldest first</Label><View style={ui.row}>{brief.filter(r=>r.sentiment).slice(0,5).reverse().map(r=><SentimentChip key={r.id} value={r.sentiment!}/>)}</View><Label>{open.filter(a=>a.customerId===selected.id).length} open · {open.filter(a=>a.customerId===selected.id&&(late(a)||a.status==='Delayed')).length} delayed or overdue</Label></Card>
 <SectionHeader title="Acknowledge in this meeting"/>{open.some(a=>a.customerId===selected.id)?open.filter(a=>a.customerId===selected.id).map(actionCard):<EmptyState title="No open commitments"/>}
 {(['appreciation','concerns'] as const).map(key=><View key={key} style={ui.stack}><SectionHeader title={key==='appreciation'?'Recent appreciation':'Key concerns'}/><Card><Label>{brief.filter(r=>r[key]).slice(0,3).map(r=>String(r[key])).join('\n')||'None recorded'}</Label></Card></View>)}
 <SectionHeader title="Last 5 conversations"/>{history.filter(r=>r.customerId===selected.id).slice(0,5).map(r=><TimelineItem key={r.id} title={String(r.meetingType||r.kind)} date={formatDate(r.date||'')}><Pressable accessibilityRole="button" accessibilityLabel={'Expand '+r.title} onPress={()=>setExpanded(expanded===r.id?'':r.id)} style={ui.control}><Text numberOfLines={expanded===r.id?undefined:2} style={t.type.body}>{r.title}{r.description?' · '+r.description:''}</Text></Pressable>{r.sentiment&&<SentimentChip value={r.sentiment}/>}</TimelineItem>)}{!history.some(r=>r.customerId===selected.id)&&<EmptyState title="No conversations yet"/>}</>:page==='Home'?<>
 <Label kind="display">Good {stamp.getHours()<12?'morning':stamp.getHours()<18?'afternoon':'evening'}{member?.name?', '+member.name.split(' ')[0]:''}</Label><Label kind="callout">{formatDate(now)}</Label><Button title="Capture feedback" onPress={()=>void startCapture()}/>
 <SectionHeader title="Next up"/>{next?<Card><Label kind="caption">{customerName(next.customerId)}</Label><Label kind="title">{next.title}</Label><DueLabel due={next.due||next.date||''} today={now}/><Button title={next.kind==='action'?'Update':'Open brief'} onPress={()=>showRecord(next)}/></Card>:<EmptyState title="You’re all caught up"/>}
 <View style={ui.row}>{['Open','Overdue'].map(v=><Card key={v} label={v+' commitments'} onPress={()=>{setActionFilter(v);navigate('Actions');}}><Label kind="h1" color={v==='Overdue'&&overdue.length?t.color.danger.fg:t.color.text}>{v==='Open'?open.length:overdue.length}</Label><Label>{v==='Open'?'Open commitments':v}</Label></Card>)}</View>
 <SectionHeader title="Upcoming meetings" onSeeAll={meetings.length>3?()=>setAllMeetings(true):undefined}/>{meetings.length?meetings.slice(0,3).map(meetingCard):<EmptyState title="No upcoming meetings"/>}
 <SectionHeader title="Recent customers" onSeeAll={()=>navigate('Customers')}/>{recent.length?recent.slice(0,4).map(customerCard):<EmptyState title="No customers yet"/>}</>:<>
 <Card><Label kind="title">Local due-date reminders</Label><Label>Receive a reminder on this phone for commitments assigned to you.</Label><Button title={remindersOn?'Turn off reminders':'Enable reminders'} variant="secondary" onPress={async()=>{if(remindersOn){await Notifications.cancelAllScheduledNotificationsAsync();await SecureStore.deleteItemAsync('customer360.reminders');setRemindersOn(false);}else await enableReminders();}}/></Card>
 {!alerts.length&&<EmptyState title="No alerts"/>}{groups.map(g=>{const items=alerts.filter(a=>alertGroup(a.id)===g);return items.length?<View key={g} style={ui.stack}><SectionHeader title={g}/>{items.map(a=><Card key={a.id} onPress={()=>{const ids=[...new Set([...read,a.id])];setRead(ids);void AsyncStorage.setItem('read:'+member?.email,JSON.stringify(ids));showRecord(a.record);}} label={a.title}><Label kind="title">{a.title}</Label><Label>{customerName(a.record.customerId)} · {a.message}</Label>{(a.record.due||a.record.date)&&<DueLabel due={a.record.due||a.record.date||''} today={now}/>}<ChevronRight color={t.primary[700]}/></Card>)}</View>:null;})}</>}
 </ScrollView>}
 {selected&&<View style={ui.footer}><Button title="Capture this conversation" onPress={()=>void startCapture(selected)}/></View>}
 <BottomTabBar page={page} change={navigate} count={unread}/>
 <BottomSheet visible={account} title="Account" close={()=>setAccount(false)}><AccountInfo name={member?.name||''} role={member?.role||''} email={member?.email||''} version={Constants.expoConfig?.version||''} logout={()=>confirmDialog('Sign out of Customer 360?','','Sign out',()=>{setAccount(false);void signOut();})}/></BottomSheet>
 <BottomSheet visible={allMeetings} title="Upcoming meetings" close={()=>setAllMeetings(false)}>{meetings.map(m=><Button key={m.id} title={m.title+' · '+formatDate(m.date||'')} variant="secondary" onPress={()=>{setAllMeetings(false);showRecord(m);}}/>)}</BottomSheet>
 <BottomSheet visible={!!edit} title={edit?.kind==='feedback'?'Capture feedback':'Update commitment'} close={dismiss} footer={saveButton}>
 {message}{edit?.kind==='feedback'?<>
 <CustomerPicker customers={recent} selected={customerId} select={setCustomerId} query={customerQuery} search={setCustomerQuery}/>
 <TextField label="Summary" value={title} onChange={setTitle} multiline/><Button icon={Mic} title={listening?'Stop listening':'Dictate summary'} variant="secondary" onPress={()=>void toggleVoice()}/>
 <Button title={'Meeting date · '+formatDate(date)} variant="secondary" onPress={()=>setDateField('date')}/>
 <Label kind="callout">Overall sentiment</Label><View style={ui.row}>{['Positive','Neutral','Concerned','Critical'].map(v=><Pressable key={v} accessibilityRole="radio" accessibilityLabel={v} accessibilityState={{checked:sentiment===v}} style={ui.control} onPress={()=>setSentiment(v)}><SentimentChip value={v}/>{sentiment===v&&<Label>✓</Label>}</Pressable>)}</View>
 <Button title={more?'Hide details':'More details'} variant="ghost" onPress={()=>setMore(!more)}/>{more&&<>
 {['meetingType','participants','concerns'].map((k,i)=><TextField key={k} label={['Meeting type','Participants (comma separated)','Concerns'][i]} value={String(edit[k]||'')} onChange={v=>setEdit({...edit,[k]:k==='participants'?v.split(','):v})}/>)}
 <Button title={edit.requiresAction?'Remove follow-up action':'Add follow-up action'} variant="secondary" onPress={()=>setEdit({...edit,requiresAction:!edit.requiresAction})}/>{!!edit.requiresAction&&<><TextField label="Action description" value={String(edit.actionDescription||'')} onChange={v=>setEdit({...edit,actionDescription:v})}/><TextField label="Owner email" value={String(edit.actionOwnerEmail||'')} onChange={v=>setEdit({...edit,actionOwnerEmail:v})} keyboardType="email-address" autoCapitalize="none"/><Button title={'Action due date · '+(formatDate(String(edit.actionDue||''))||'Choose date')} onPress={()=>setDateField('actionDue')}/></>}
 <TextField label="Additional context" value={notes} onChange={setNotes} multiline/></>}
 {!!dateField&&<DateTimePicker value={new Date((dateField==='date'?date:String(edit.actionDue||now))+'T12:00:00')} mode="date" onChange={(e,d)=>{const target=dateField;setDateField('');if(e.type==='set'&&d){const value=d.toLocaleDateString('en-CA');if(target==='date')setDate(value);else setEdit({...edit,actionDue:value});}}}/>}</>:edit?<><Label kind="title">{title}</Label><SegmentedControl options={['Open','In Progress','Delayed','Closed']} value={status} onChange={v=>{setStatus(v);void Haptics.selectionAsync();}}/><TextField label={status==='Closed'?'Closure remarks':'Progress notes'} value={notes} onChange={setNotes} multiline/>{edit.confirmationRequired&&<Button title={confirmed?'Customer confirmed':'Record customer confirmation'} variant="secondary" onPress={()=>setConfirmed(!confirmed)}/>}
 <SectionHeader title="Evidence"/>{Array.isArray(edit.attachments)&&edit.attachments.map(f=><AttachmentTile key={f.id} name={f.name} size={f.size} status="Attached" open={async()=>{try{const response=await fetch(session.url+'/api/files?id='+encodeURIComponent(f.id),{credentials:'include',headers:authHeaders(session),signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Unable to open this attachment.');const reader=new FileReader();reader.onload=()=>{const uri=String(reader.result);if(f.type==='application/pdf')void displayPdf(uri.slice(uri.indexOf(',')+1),0).catch(()=>setError('This PDF could not be opened.'));else{setPdf('');setPreview(uri);}};reader.readAsDataURL(await response.blob());}catch(e){setError((e as Error).message);}}}/>)}<Button title="Add photo / Choose file" loading={uploading} variant="secondary" icon={Paperclip} onPress={()=>attach(edit)}/>{preview&&<><Image accessibilityLabel="Evidence preview" source={{uri:preview}} style={{width:'100%',height:t.touch.capture*4}}/>{pdf&&<><Label>Page {pdfPage+1} of {pdfPages}</Label><Button title="Previous page" disabled={!pdfPage} onPress={()=>void displayPdf(pdf,pdfPage-1)}/><Button title="Next page" disabled={pdfPage+1>=pdfPages} onPress={()=>void displayPdf(pdf,pdfPage+1)}/></>}<Button title="Close preview" onPress={()=>setPreview('')}/></>}</>:null}
 </BottomSheet></SafeAreaView>;
}


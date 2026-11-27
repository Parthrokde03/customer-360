import React from 'react';
import {Pressable,Text,View,StyleSheet,Image} from 'react-native';
import {Bell,House,Users,ClipboardCheck,Plus,Calendar,Paperclip,WifiOff,FileText} from 'lucide-react-native';
import {theme as t} from '../theme/tokens';
import {Badge,Button,Label,Muted,ui} from './ui';
import {dueLabel} from '../utils/dates';
const s=StyleSheet.create({
 header:{paddingHorizontal:t.space.lg,paddingTop:t.space.sm,paddingBottom:t.space.sm,flexDirection:'row',alignItems:'center',backgroundColor:t.color.background,gap:t.space.md},
 avatar:{alignItems:'center',justifyContent:'center',borderRadius:t.radius.chip},
 bar:{flexDirection:'row',backgroundColor:t.color.surface,borderTopWidth:1,borderColor:t.color.border,paddingBottom:t.space.xs},
 tab:{flex:1,minHeight:60,alignItems:'center',justifyContent:'center',gap:2},
 capture:{width:48,height:48,backgroundColor:t.primary[700],borderRadius:16,alignItems:'center',justifyContent:'center'},
 dot:{position:'absolute',top:-4,right:-10,minWidth:18,height:18,paddingHorizontal:4,borderRadius:9,backgroundColor:t.color.danger.fg,alignItems:'center',justifyContent:'center'},
 skeleton:{backgroundColor:t.color.surfaceMuted,height:14,borderRadius:7},
 thumbnail:{width:44,height:44,borderRadius:t.radius.field},
 tile:{flexDirection:'row',alignItems:'center',gap:t.space.md,padding:t.space.md,borderRadius:t.radius.field,borderWidth:1,borderColor:t.color.border,backgroundColor:t.color.surface},
});
const palette=[[t.primary[50],t.primary[800]],[t.color.info.bg,t.color.info.fg],[t.color.warning.bg,t.color.warning.fg],['#F4F0FB','#5B3F8F']] as const;
export function Avatar({name,size=40}:{name:string;size?:number}){const index=Array.from(name).reduce((n,c)=>n+c.charCodeAt(0),0)%palette.length;const [bg,fg]=palette[index];
 return <View style={[s.avatar,{width:size,height:size,backgroundColor:bg}]}><Text maxFontSizeMultiplier={1} style={{fontFamily:'DMSans_600SemiBold',fontSize:Math.round(size*0.36),color:fg}}>{name.trim().split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase()||'?'}</Text></View>;}
export function AppHeader({title,subtitle,name,account,back}:{title:string;subtitle?:string;name:string;account:()=>void;back?:React.ReactNode}){
 return <View style={s.header}>{back}<View style={ui.grow}>{!!subtitle&&<Label kind="overline" color={t.primary[700]}>{subtitle}</Label>}<Label kind="h1" lines={1}>{title}</Label></View><Pressable accessibilityRole="button" accessibilityLabel="Open account" onPress={account} hitSlop={6}><Avatar name={name} size={36}/></Pressable></View>;}
const tabs=[['Home',House],['Customers',Users],['Capture',Plus],['Actions',ClipboardCheck],['Alerts',Bell]] as const;
export function BottomTabBar({page,change,count,canCapture=true}:{page:string;change:(s:string)=>void;count:number;canCapture?:boolean}){return <View style={s.bar}>{tabs.filter(([name])=>canCapture||name!=='Capture').map(([name,Icon])=>{
 const active=name===page,center=name==='Capture',color=active?t.primary[700]:t.color.textSecondary;
 return <Pressable key={name} accessibilityRole="tab" accessibilityLabel={name+(name==='Alerts'&&count?', '+count+' unread':'')} accessibilityState={{selected:active}} onPress={()=>change(name)} style={({pressed})=>[s.tab,pressed&&ui.pressed]}>
  {center?<View style={s.capture}><Icon color={t.color.surface} size={24} strokeWidth={2.2}/></View>:<View><Icon color={color} size={22} strokeWidth={active?2.2:1.8}/>{name==='Alerts'&&count>0&&<View style={s.dot}><Text maxFontSizeMultiplier={1} style={{fontFamily:'DMSans_600SemiBold',fontSize:10,color:t.color.surface}}>{count>99?'99+':count}</Text></View>}</View>}
  {!center&&<Text maxFontSizeMultiplier={t.fontScaleCap} style={[t.type.caption,{color,fontFamily:active?'DMSans_600SemiBold':'DMSans_500Medium'}]}>{name}</Text>}</Pressable>;
 })}</View>;}
export function DueLabel({due,today,closed=false}:{due:string;today:string;closed?:boolean}){const late=!closed&&!!due&&due<today;const soon=!closed&&!!due&&!late&&Date.parse(due)-Date.parse(today)<=3*86400000;return <Badge icon={Calendar} label={dueLabel(due,today,closed)} tone={late?'danger':soon?'warning':'neutral'}/>;}
export function TimelineItem({title,date,children,last}:{title:string;date:string;children:React.ReactNode;last?:boolean}){return <View style={{flexDirection:'row',gap:t.space.md}}><View style={{alignItems:'center',width:12}}><View style={{width:10,height:10,borderRadius:5,backgroundColor:t.primary[600],marginTop:6}}/>{!last&&<View style={{flex:1,width:2,backgroundColor:t.color.border,marginTop:4}}/>}</View><View style={[ui.grow,{paddingBottom:t.space.lg,gap:4}]}><Muted>{date} · {title}</Muted>{children}</View></View>;}
export function AttachmentTile({name,size,status,thumbnail,open}:{name:string;size:number;status:string;thumbnail?:string;open:()=>void}){const pdf=/\.pdf$/i.test(name);const Icon=pdf?FileText:Paperclip;return <Pressable accessibilityRole="button" accessibilityLabel={'Open '+name} onPress={open} style={({pressed})=>[s.tile,pressed&&{backgroundColor:t.color.surfaceMuted}]}>{thumbnail?<Image alt={name} source={{uri:thumbnail}} style={s.thumbnail}/>:<View style={[s.thumbnail,{backgroundColor:t.primary[50],alignItems:'center',justifyContent:'center'}]}><Icon size={20} color={t.primary[700]}/></View>}<View style={ui.grow}><Label kind="callout" lines={1}>{name}</Label><Muted>{Math.ceil(size/1024)} KB · {status}</Muted></View></Pressable>;}
export function OfflineBanner(){return <View style={{flexDirection:'row',alignItems:'center',gap:t.space.sm,marginHorizontal:t.space.lg,padding:t.space.sm,paddingHorizontal:t.space.md,borderRadius:t.radius.field,backgroundColor:t.color.warning.bg}}><WifiOff size={16} color={t.color.warning.fg}/><Text style={[t.type.caption,{color:t.color.warning.fg}]}>You're offline. Changes will fail until you reconnect.</Text></View>;}
export function Skeleton(){return <View accessible accessibilityLabel="Loading" style={[ui.content,{flex:1}]}>{[0,1,2].map(i=><View key={i} style={[ui.panel,{gap:t.space.sm}]}><View style={[s.skeleton,{width:'40%'}]}/><View style={[s.skeleton,{width:'85%'}]}/><View style={[s.skeleton,{width:'60%'}]}/></View>)}</View>;}
export function AccountInfo({name,email,role,version,logout,reminders}:{name:string;email:string;role:string;version:string;logout:()=>void;reminders?:React.ReactNode}){return <View style={{gap:t.space.lg}}>
 <View style={{alignItems:'center',gap:t.space.sm,paddingVertical:t.space.sm}}><Avatar name={name} size={64}/><Label kind="h2">{name}</Label><Muted kind="callout">{email}</Muted>{!!role&&<Badge label={role.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())} tone="info"/>}</View>
 {reminders}
 <Button title="Sign out" onPress={logout} variant="outline"/>
 <Text style={[t.type.caption,{color:t.color.textDisabled,textAlign:'center'}]}>Customer 360 · Version {version}</Text></View>;}

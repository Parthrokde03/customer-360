import React from 'react';
import {Pressable,Text,View,StyleSheet,Image} from 'react-native';
import {Bell,House,Users,ClipboardCheck,Plus,Calendar,Paperclip,WifiOff} from 'lucide-react-native';
import {theme as t} from '../theme/tokens';
import {Badge,Button,Card,Label,ui} from './ui';
import {dueLabel} from '../utils/dates';
const s=StyleSheet.create({
 header:{paddingHorizontal:t.space.screen,paddingVertical:t.space.sm,flexDirection:'row',alignItems:'center',backgroundColor:t.color.surface,gap:t.space.sm},
 grow:{flex:1},avatar:{width:t.touch.min,height:t.touch.min,borderRadius:t.radius.chip,alignItems:'center',justifyContent:'center'},
 bar:{flexDirection:'row',backgroundColor:t.color.surface,borderTopWidth:1,borderColor:t.color.border},
 tab:{flex:1,minHeight:t.touch.capture,alignItems:'center',justifyContent:'center',gap:t.space.xs,borderTopWidth:3,borderTopColor:'transparent'},
 active:{borderTopColor:t.primary[600]},capture:{width:t.touch.capture,height:t.touch.capture,backgroundColor:t.primary[700],borderRadius:t.radius.chip,alignItems:'center',justifyContent:'center',elevation:t.elevation.sheet},
 skeleton:{backgroundColor:t.color.surfaceMuted,minHeight:t.space.lg,borderRadius:t.radius.field},thumbnail:{width:t.touch.capture,height:t.touch.capture,borderRadius:t.radius.field},
});
export function Avatar({name}:{name:string}){const index=Array.from(name).reduce((n,c)=>n+c.charCodeAt(0),0)%3;return <View style={[s.avatar,{backgroundColor:[t.primary[100],t.color.info.bg,t.color.warning.bg][index]}]}><Label kind="callout">{name.trim().split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase()||'?'}</Label></View>;}
export function AppHeader({title,name,account}:{title:string;name:string;account:()=>void}){return <View style={s.header}><View style={s.grow}><Label kind="h1">{title}</Label></View><Pressable accessibilityRole="button" accessibilityLabel="Open account" onPress={account}><Avatar name={name}/></Pressable></View>;}
const tabs=[['Home',House],['Customers',Users],['Capture',Plus],['Actions',ClipboardCheck],['Alerts',Bell]] as const;
export function BottomTabBar({page,change,count}:{page:string;change:(s:string)=>void;count:number}){return <View style={s.bar}>{tabs.map(([name,Icon])=>{
 const active=name===page,center=name==='Capture',color=active?t.primary[700]:t.color.textSecondary;
 return <Pressable key={name} accessibilityRole="tab" accessibilityLabel={name+(name==='Alerts'&&count?', '+count+' unread':'')} accessibilityState={{selected:active}} onPress={()=>change(name)} style={({pressed})=>[s.tab,active&&s.active,pressed&&ui.pressed]}><View style={center?s.capture:ui.row}><Icon color={center?t.color.surface:color} size={t.icon.size} strokeWidth={t.icon.stroke} fill={active?t.primary[100]:'none'}/>{name==='Alerts'&&count>0&&<Text maxFontSizeMultiplier={t.fontScaleCap} style={t.type.caption}>{count}</Text>}</View><Text maxFontSizeMultiplier={t.fontScaleCap} style={[t.type.caption,{color}]}>{name}</Text></Pressable>;
 })}</View>;}
export function DueLabel({due,today,closed=false}:{due:string;today:string;closed?:boolean}){return <Badge icon={Calendar} label={dueLabel(due,today,closed)} tone={!closed&&due&&due<today?'danger':'neutral'}/>;}
export function ListItem({title,detail,onPress}:{title:string;detail?:string;onPress?:()=>void}){return <Card onPress={onPress} label={title}><Label kind="title">{title}</Label>{!!detail&&<Label kind="callout">{detail}</Label>}</Card>;}
export function TimelineItem({title,date,children}:{title:string;date:string;children:React.ReactNode}){return <Card><Label kind="caption">{date}</Label><Label kind="title">{title}</Label>{children}</Card>;}
export function AttachmentTile({name,size,status,thumbnail,open}:{name:string;size:number;status:string;thumbnail?:string;open:()=>void}){return <Card onPress={open} label={'Open '+name}>{thumbnail?<Image alt={name} source={{uri:thumbnail}} style={s.thumbnail}/>:<Paperclip color={t.primary[700]}/>}<Label>{name}</Label><Label kind="caption">{Math.ceil(size/1024)} KB · {status}</Label></Card>;}
export function OfflineBanner(){return <Badge icon={WifiOff} label="Offline · Check your connection" tone="warning"/>;}
export function Skeleton({variant='card'}:{variant?:'card'|'row'|'text'}){return <View accessible accessibilityLabel="Loading" style={variant==='card'?ui.panel:ui.stack}><View style={s.skeleton}/>{variant!=='text'&&<View style={s.skeleton}/>}</View>;}
export function AccountInfo({name,email,role,version,logout}:{name:string;email:string;role:string;version:string;logout:()=>void}){return <><Avatar name={name}/><Label kind="title">{name}</Label><Label>{email}</Label><Badge label={role}/><Label kind="caption">Version {version}</Label><Button title="Sign out" onPress={logout} variant="destructive"/></>;}


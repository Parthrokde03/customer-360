import {useReducedMotion} from '../utils/device';
import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import type { TextInputProps } from 'react-native';
import { AlertCircle, BadgeCheck, CircleMinus, Eye, EyeOff, Inbox, Smile, OctagonAlert, X } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { theme as t, sentimentTone } from '../theme/tokens';

type Children = {children:React.ReactNode};
export const ui = StyleSheet.create({
  screen:{flex:1,backgroundColor:t.color.background}, content:{padding:t.space.screen,gap:t.space.lg},
  stack:{gap:t.space.md}, row:{flexDirection:'row',alignItems:'center',gap:t.space.sm,flexWrap:'wrap'},
  panel:{backgroundColor:t.color.surface,borderColor:t.color.border,borderWidth:1,elevation:t.elevation.card,borderRadius:t.radius.card,padding:t.space.lg,gap:t.space.sm},
  control:{minHeight:t.touch.min,minWidth:t.touch.min,paddingHorizontal:t.space.lg,borderRadius:t.radius.button,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:t.space.sm},
  pressed:{opacity:t.motion.pressedOpacity,transform:[{scale:t.motion.pressedScale}]},
  field:{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:t.color.borderStrong,borderRadius:t.radius.field,backgroundColor:t.color.surface},
  input:{flex:1,minHeight:t.touch.min,padding:t.space.md,color:t.color.text,...t.type.body},
  badge:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:t.space.xs,paddingHorizontal:t.space.sm,paddingVertical:t.space.xs,borderRadius:t.radius.chip,borderWidth:1},
  footer:{padding:t.space.md,backgroundColor:t.color.surface,borderTopWidth:1,borderColor:t.color.border},
  backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.35)'},
  sheet:{maxHeight:'95%',backgroundColor:t.color.background,borderTopLeftRadius:t.radius.sheet,borderTopRightRadius:t.radius.sheet,elevation:t.elevation.sheet},
  handle:{height:t.space.xs,width:t.space.xxl,alignSelf:'center',margin:t.space.sm,backgroundColor:t.color.borderStrong,borderRadius:t.radius.chip},
});
export function Label({children,kind='body',color=t.color.text}:{kind?:keyof typeof t.type;color?:string}&Children){
 return <Text style={[t.type[kind],{color}]}>{children}</Text>;
}
export function Button({title,onPress,variant='primary',disabled=false,loading=false,icon:Icon,small=false}:{title:string;onPress:()=>void;variant?:'primary'|'secondary'|'ghost'|'destructive';disabled?:boolean;loading?:boolean;icon?:LucideIcon;small?:boolean}){
 const filled=variant==='primary'||variant==='destructive';
 const fg=filled?t.color.surface:t.primary[800];
 const bg=variant==='primary'?t.primary[700]:variant==='destructive'?t.color.danger.fg:variant==='secondary'?t.primary[50]:'transparent';
 return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled:disabled||loading,busy:loading}} disabled={disabled||loading} onPress={onPress} hitSlop={small?t.touch.smallSlop:0} style={({pressed})=>[ui.control,{backgroundColor:bg,minHeight:small?t.touch.small:t.touch.min,opacity:disabled?.6:1},pressed&&ui.pressed]}>
 {loading?<ActivityIndicator color={fg}/>:Icon?<Icon color={fg} {...iconProps}/>:null}<Label kind="callout" color={fg}>{title}</Label></Pressable>;
}
const iconProps={size:t.icon.size,strokeWidth:t.icon.stroke};
export function IconButton({icon:Icon,label,onPress}:{icon:LucideIcon;label:string;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({pressed})=>[ui.control,pressed&&ui.pressed]}><Icon {...iconProps} color={t.primary[700]}/></Pressable>;
}
export function TextField({label,value,onChange,helper,error,secure,clearable,...props}:{label:string;value:string;onChange:(v:string)=>void;helper?:string;error?:string;secure?:boolean;clearable?:boolean}&Omit<TextInputProps,'onChange'>){
 const [focus,setFocus]=useState(false),[visible,setVisible]=useState(false);
 return <View style={ui.stack}><Label kind="callout">{label}</Label><View style={[ui.field,focus&&{borderWidth:2,borderColor:t.color.focus},!!error&&{borderColor:t.color.danger.fg}]}>
 <TextInput {...props} accessibilityLabel={label} style={ui.input} value={value} onChangeText={onChange} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} secureTextEntry={secure&&!visible}/>
 {secure?<IconButton icon={visible?EyeOff:Eye} label={visible?'Hide password':'Show password'} onPress={()=>setVisible(!visible)}/>:clearable&&value?<IconButton icon={X} label={'Clear '+label} onPress={()=>onChange('')}/>:null}</View>
 {error?<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{color:t.color.danger.fg}}>{error}</Text>:helper?<Label kind="caption">{helper}</Label>:null}</View>;
}
export function SearchField(p:{label:string;value:string;onChange:(v:string)=>void}){return <TextField {...p} clearable returnKeyType="search"/>;}
export function Card({children,onPress,label}:Children&{onPress?:()=>void;label?:string}){return onPress?<Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({pressed})=>[ui.panel,pressed&&ui.pressed]}>{children}</Pressable>:<View style={ui.panel}>{children}</View>;}
export function SegmentedControl({options,value,onChange}:{options:string[];value:string;onChange:(s:string)=>void}){return <View style={ui.row}>{options.map(s=><Pressable key={s} accessibilityRole="radio" accessibilityState={{checked:s===value}} accessibilityLabel={s} onPress={()=>onChange(s)} style={({pressed})=>[ui.control,{backgroundColor:s===value?t.primary[100]:t.color.surfaceMuted},pressed&&ui.pressed]}><Label kind="callout">{s}</Label></Pressable>)}</View>;}
type Tone=keyof Pick<typeof t.color,'danger'|'warning'|'success'|'info'|'neutral'>;
export function Badge({label,tone='neutral',icon:Icon}:{label:string;tone?:Tone;icon?:LucideIcon}){const c=t.color[tone];return <View style={[ui.badge,{backgroundColor:c.bg,borderColor:c.border}]}>{Icon&&<Icon color={c.fg} size={t.space.lg}/>}<Text maxFontSizeMultiplier={t.fontScaleCap} style={[t.type.caption,{color:c.fg}]}>{label}</Text></View>;}
export function StatusBadge({status}:{status:string}){return <Badge label={status} tone={status==='Overdue'?'danger':status==='Delayed'?'warning':status==='Closed'?'success':status==='In Progress'?'info':'neutral'}/>;}
export function SentimentChip({value}:{value:string}){if(!(value in sentimentTone))return null;const v=value as keyof typeof sentimentTone;return <Badge label={v} tone={sentimentTone[v]} icon={{Positive:Smile,Neutral:CircleMinus,Concerned:AlertCircle,Critical:OctagonAlert}[v]}/>;}
export function EmptyState({title,helper,action}: {title:string;helper?:string;action?:React.ReactNode}){return <Card><Inbox {...iconProps} color={t.primary[700]}/><Label kind="title">{title}</Label>{helper&&<Label>{helper}</Label>}{action}</Card>;}
export function ErrorState({message,retry}:{message:string;retry:()=>void}){return <Card><Text accessibilityRole="alert">{message}</Text><Button title="Retry" onPress={retry} variant="secondary"/></Card>;}
export function SectionHeader({title,onSeeAll}:{title:string;onSeeAll?:()=>void}){return <View style={ui.row}><Label kind="h2">{title}</Label>{onSeeAll&&<Button title="See all" onPress={onSeeAll} variant="ghost" small/>}</View>;}
export function BottomSheet({visible,title,close,children,footer}:{visible:boolean;title:string;close:()=>void;footer?:React.ReactNode}&Children){const reduced=useReducedMotion();return <Modal visible={visible} transparent animationType={reduced?"fade":"slide"} onRequestClose={close}><KeyboardAvoidingView style={ui.backdrop} behavior={Platform.OS==='ios'?'padding':undefined}><Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Dismiss sheet" onPress={close}/><View style={ui.sheet}><View style={ui.handle}/><View style={ui.row}><IconButton label="Close" icon={X} onPress={close}/><Label kind="h2">{title}</Label></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content}>{children}</ScrollView>{footer&&<View style={ui.footer}>{footer}</View>}</View></KeyboardAvoidingView></Modal>;}
export function confirmDialog(title:string,message:string,action:string,confirm:()=>void){Alert.alert(title,message,[{text:'Cancel',style:'cancel'},{text:action,style:'destructive',onPress:confirm}]);}
export function Snackbar({message,undo}:{message:string;undo?:()=>void}){return <View accessibilityLiveRegion="polite" style={ui.panel}><Badge label={message} icon={BadgeCheck} tone="success"/>{undo&&<Button title="Undo" variant="ghost" onPress={undo}/>}</View>;}


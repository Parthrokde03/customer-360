import {useReducedMotion} from '../utils/device';
import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import type { TextInputProps } from 'react-native';
import { AlertCircle, BadgeCheck, CircleMinus, Eye, EyeOff, Inbox, Smile, OctagonAlert, X, Search, ChevronRight } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { theme as t, sentimentTone } from '../theme/tokens';

type Children = {children:React.ReactNode};
export const ui = StyleSheet.create({
  screen:{flex:1,backgroundColor:t.color.background},
  content:{padding:t.space.lg,paddingBottom:t.space.xxl,gap:t.space.md},
  stack:{gap:t.space.sm},
  row:{flexDirection:'row',alignItems:'center',gap:t.space.sm,flexWrap:'wrap'},
  rowNoWrap:{flexDirection:'row',alignItems:'center',gap:t.space.md},
  grow:{flex:1,minWidth:0},
  panel:{backgroundColor:t.color.surface,borderColor:t.color.border,borderWidth:1,borderRadius:t.radius.card,padding:t.space.lg,gap:t.space.xs},
  control:{minHeight:t.touch.min,paddingHorizontal:t.space.lg,borderRadius:t.radius.button,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:t.space.sm},
  pressed:{opacity:t.motion.pressedOpacity},
  field:{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:t.color.border,borderRadius:t.radius.field,backgroundColor:t.color.surface,paddingLeft:t.space.md},
  input:{flex:1,minHeight:t.touch.min,paddingHorizontal:t.space.sm,paddingVertical:t.space.md,color:t.color.text,...t.type.body},
  badge:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:t.space.xs,paddingHorizontal:t.space.sm,paddingVertical:3,borderRadius:t.radius.chip},
  footer:{paddingHorizontal:t.space.lg,paddingVertical:t.space.md,backgroundColor:t.color.surface,borderTopWidth:1,borderColor:t.color.border},
  backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(10,30,28,.45)'},
  sheet:{maxHeight:'94%',backgroundColor:t.color.background,borderTopLeftRadius:t.radius.sheet,borderTopRightRadius:t.radius.sheet,overflow:'hidden'},
  handle:{height:4,width:36,alignSelf:'center',marginTop:t.space.sm,backgroundColor:t.color.borderStrong,borderRadius:t.radius.chip},
  sheetHead:{flexDirection:'row',alignItems:'center',paddingLeft:t.space.lg,paddingRight:t.space.xs,paddingVertical:t.space.xs},
  chip:{height:36,paddingHorizontal:14,borderRadius:t.radius.chip,justifyContent:'center',borderWidth:1},
  listCard:{backgroundColor:t.color.surface,borderColor:t.color.border,borderWidth:1,borderRadius:t.radius.card,overflow:'hidden'},
  listRow:{flexDirection:'row',alignItems:'center',gap:t.space.md,paddingHorizontal:t.space.lg,paddingVertical:t.space.md,minHeight:t.touch.capture},
  divider:{height:1,backgroundColor:t.color.border,marginLeft:t.space.lg},
});
export function Label({children,kind='body',color=t.color.text,lines}:{kind?:keyof typeof t.type;color?:string;lines?:number}&Children){
 return <Text numberOfLines={lines} maxFontSizeMultiplier={t.fontScaleCap} style={[t.type[kind],{color}]}>{children}</Text>;
}
export function Muted({children,kind='caption',lines}:{kind?:keyof typeof t.type;lines?:number}&Children){return <Label kind={kind} color={t.color.textSecondary} lines={lines}>{children}</Label>;}
export function Button({title,onPress,variant='primary',disabled=false,loading=false,icon:Icon,small=false,full=true}:{title:string;onPress:()=>void;variant?:'primary'|'secondary'|'ghost'|'destructive'|'outline';disabled?:boolean;loading?:boolean;icon?:LucideIcon;small?:boolean;full?:boolean}){
 const filled=variant==='primary'||variant==='destructive';
 const fg=filled?t.color.surface:t.primary[700];
 const bg=variant==='primary'?t.primary[700]:variant==='destructive'?t.color.danger.fg:variant==='secondary'?t.primary[50]:variant==='outline'?t.color.surface:'transparent';
 return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled:disabled||loading,busy:loading}} disabled={disabled||loading} onPress={onPress} hitSlop={small?t.touch.smallSlop:0}
  style={({pressed})=>[ui.control,{backgroundColor:bg,minHeight:small?t.touch.small:t.touch.min,opacity:disabled?.5:1,alignSelf:full?'stretch':'flex-start',paddingHorizontal:small?t.space.md:t.space.lg},variant==='outline'&&{borderWidth:1,borderColor:t.color.border},pressed&&ui.pressed]}>
 {loading?<ActivityIndicator color={fg}/>:Icon?<Icon color={fg} size={small?18:20} strokeWidth={2}/>:null}<Label kind="callout" color={fg}>{title}</Label></Pressable>;
}
const iconProps={size:t.icon.size,strokeWidth:t.icon.stroke};
export function IconButton({icon:Icon,label,onPress,color=t.primary[700]}:{icon:LucideIcon;label:string;onPress:()=>void;color?:string}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({pressed})=>[{width:t.touch.min,height:t.touch.min,alignItems:'center',justifyContent:'center',borderRadius:t.radius.chip},pressed&&{backgroundColor:t.color.surfaceMuted}]}><Icon {...iconProps} color={color}/></Pressable>;
}
export function TextField({label,value,onChange,helper,error,secure,clearable,hideLabel,required,icon:Icon,...props}:{label:string;value:string;onChange:(v:string)=>void;helper?:string;error?:string;secure?:boolean;clearable?:boolean;hideLabel?:boolean;required?:boolean;icon?:LucideIcon}&Omit<TextInputProps,'onChange'>){
 const [focus,setFocus]=useState(false),[visible,setVisible]=useState(false);
 return <View style={{gap:6}}>{!hideLabel&&<Label kind="callout" color={t.color.textSecondary}>{label}{required&&<Text style={{color:t.color.danger.fg}}> *</Text>}</Label>}<View style={[ui.field,focus&&{borderColor:t.color.focus,borderWidth:2,paddingLeft:t.space.md-1},!!error&&{borderColor:t.color.danger.fg}]}>
 {Icon&&<Icon size={18} color={t.color.textSecondary} strokeWidth={2}/>}
 <TextInput {...props} accessibilityLabel={label} placeholderTextColor={t.color.textDisabled} style={[ui.input,props.multiline&&{minHeight:110,textAlignVertical:'top'}]} value={value} onChangeText={onChange} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} secureTextEntry={secure&&!visible}/>
 {secure?<IconButton icon={visible?EyeOff:Eye} label={visible?'Hide password':'Show password'} onPress={()=>setVisible(!visible)} color={t.color.textSecondary}/>:clearable&&value?<IconButton icon={X} label={'Clear '+label} onPress={()=>onChange('')} color={t.color.textSecondary}/>:null}</View>
 {error?<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[t.type.caption,{color:t.color.danger.fg}]}>{error}</Text>:helper?<Muted>{helper}</Muted>:null}</View>;
}
export function SearchField(p:{label:string;value:string;onChange:(v:string)=>void}){return <TextField {...p} hideLabel placeholder={p.label} icon={Search} clearable returnKeyType="search"/>;}
export function Card({children,onPress,label,tone}:Children&{onPress?:()=>void;label?:string;tone?:'danger'|'warning'}){
 const accent=tone?{borderLeftWidth:3,borderLeftColor:t.color[tone].fg}:null;
 return onPress?<Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({pressed})=>[ui.panel,accent,pressed&&{backgroundColor:t.color.surfaceMuted}]}>{children}</Pressable>:<View style={[ui.panel,accent]}>{children}</View>;
}
/** Grouped list in one card; rows are separated by hairlines. */
export function ListGroup({children}:Children){const items=React.Children.toArray(children).filter(Boolean);return <View style={ui.listCard}>{items.map((c,i)=><React.Fragment key={i}>{i>0&&<View style={ui.divider}/>}{c}</React.Fragment>)}</View>;}
export function ListRow({title,subtitle,left,right,onPress,label,titleLines=1}:{title:string;subtitle?:string;left?:React.ReactNode;right?:React.ReactNode;onPress?:()=>void;label?:string;titleLines?:number}){
 const body=<>{left}<View style={ui.grow}><Label kind="callout" lines={titleLines}>{title}</Label>{!!subtitle&&<Muted lines={1}>{subtitle}</Muted>}</View>{right}{onPress&&<ChevronRight size={18} color={t.color.textDisabled}/>}</>;
 return onPress?<Pressable accessibilityRole="button" accessibilityLabel={label||title} onPress={onPress} style={({pressed})=>[ui.listRow,pressed&&{backgroundColor:t.color.surfaceMuted}]}>{body}</Pressable>:<View style={ui.listRow}>{body}</View>;
}
/** Horizontally scrolling filter chips. */
export function SegmentedControl({options,value,onChange,counts,wrap}:{options:string[];value:string;onChange:(s:string)=>void;counts?:Record<string,number>;wrap?:boolean}){
 const Wrap=({children}:Children)=>wrap?<View style={[ui.row,{gap:t.space.sm}]}>{children}</View>:<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:t.space.sm,paddingRight:t.space.lg}}>{children}</ScrollView>;
 return <Wrap>{options.map(s=>{const on=s===value;return <Pressable key={s} accessibilityRole="radio" accessibilityState={{checked:on}} accessibilityLabel={s} onPress={()=>onChange(s)} hitSlop={6}
  style={({pressed})=>[ui.chip,{backgroundColor:on?t.primary[700]:t.color.surface,borderColor:on?t.primary[700]:t.color.border},pressed&&ui.pressed]}><Label kind="callout" color={on?t.color.surface:t.color.text}>{s}{counts&&counts[s]!==undefined?'  '+counts[s]:''}</Label></Pressable>;})}</Wrap>;
}
type Tone=keyof Pick<typeof t.color,'danger'|'warning'|'success'|'info'|'neutral'>;
export function Badge({label,tone='neutral',icon:Icon}:{label:string;tone?:Tone;icon?:LucideIcon}){const c=t.color[tone];return <View style={[ui.badge,{backgroundColor:c.bg}]}>{Icon&&<Icon color={c.fg} size={13} strokeWidth={2.2}/>}<Text maxFontSizeMultiplier={t.fontScaleCap} style={[t.type.caption,{color:c.fg}]}>{label}</Text></View>;}
export function StatusBadge({status}:{status:string}){return <Badge label={status} tone={status==='Overdue'?'danger':status==='Delayed'?'warning':status==='Closed'?'success':status==='In Progress'?'info':'neutral'}/>;}
export function SentimentChip({value}:{value:string}){if(!(value in sentimentTone))return null;const v=value as keyof typeof sentimentTone;return <Badge label={v} tone={sentimentTone[v]} icon={{Positive:Smile,Neutral:CircleMinus,Concerned:AlertCircle,Critical:OctagonAlert}[v]}/>;}
export function EmptyState({title,helper,action}: {title:string;helper?:string;action?:React.ReactNode}){return <View style={{alignItems:'center',gap:t.space.sm,paddingVertical:t.space.xl,paddingHorizontal:t.space.lg,borderRadius:t.radius.card,borderWidth:1,borderStyle:'dashed',borderColor:t.color.borderStrong}}><Inbox size={28} strokeWidth={1.75} color={t.primary[600]}/><Label kind="title">{title}</Label>{!!helper&&<Text style={[t.type.callout,{color:t.color.textSecondary,textAlign:'center'}]}>{helper}</Text>}{action}</View>;}
export function ErrorState({message,retry}:{message:string;retry:()=>void}){return <View style={{flexDirection:'row',alignItems:'center',gap:t.space.sm,marginHorizontal:t.space.lg,marginTop:t.space.sm,padding:t.space.md,borderRadius:t.radius.field,backgroundColor:t.color.danger.bg}}><AlertCircle size={18} color={t.color.danger.fg}/><Text accessibilityRole="alert" style={[t.type.callout,{color:t.color.danger.fg,flex:1}]}>{message}</Text><Button title="Retry" onPress={retry} variant="ghost" small full={false}/></View>;}
export function SectionHeader({title,onSeeAll,count,seeAllLabel='See all'}:{title:string;onSeeAll?:()=>void;count?:number;seeAllLabel?:string}){return <View style={[ui.rowNoWrap,{marginTop:t.space.sm,minHeight:32}]}><View style={[ui.grow,ui.rowNoWrap,{gap:t.space.sm}]}><Label kind="overline" color={t.color.textSecondary}>{title}</Label>{count!==undefined&&<Label kind="caption" color={t.color.textSecondary}>{count}</Label>}</View>{onSeeAll&&<Pressable accessibilityRole="button" accessibilityLabel={seeAllLabel+' '+title} onPress={onSeeAll} hitSlop={10}><Label kind="callout" color={t.primary[700]}>{seeAllLabel}</Label></Pressable>}</View>;}
export function BottomSheet({visible,title,close,children,footer}:{visible:boolean;title:string;close:()=>void;footer?:React.ReactNode}&Children){const reduced=useReducedMotion();return <Modal visible={visible} transparent animationType={reduced?"fade":"slide"} onRequestClose={close}><KeyboardAvoidingView style={ui.backdrop} behavior={Platform.OS==='ios'?'padding':undefined}><Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Dismiss sheet" onPress={close}/><View style={ui.sheet}><View style={ui.handle}/><View style={ui.sheetHead}><View style={ui.grow}><Label kind="h2">{title}</Label></View><IconButton label="Close" icon={X} onPress={close} color={t.color.textSecondary}/></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[ui.content,{paddingTop:t.space.xs}]}>{children}</ScrollView>{footer&&<View style={ui.footer}>{footer}</View>}</View></KeyboardAvoidingView></Modal>;}
export function confirmDialog(title:string,message:string,action:string,confirm:()=>void){Alert.alert(title,message,[{text:'Cancel',style:'cancel'},{text:action,style:'destructive',onPress:confirm}]);}
export function Snackbar({message,undo}:{message:string;undo?:()=>void}){return <View accessibilityLiveRegion="polite" style={{position:'absolute',left:t.space.lg,right:t.space.lg,bottom:96,zIndex:10,flexDirection:'row',alignItems:'center',gap:t.space.sm,backgroundColor:t.color.text,borderRadius:t.radius.field,paddingHorizontal:t.space.lg,paddingVertical:t.space.md,elevation:t.elevation.toast}}><BadgeCheck size={18} color={t.primary[200]}/><Text style={[t.type.callout,{color:t.color.surface,flex:1}]}>{message}</Text>{undo&&<Button title="Undo" variant="ghost" small full={false} onPress={undo}/>}</View>;}

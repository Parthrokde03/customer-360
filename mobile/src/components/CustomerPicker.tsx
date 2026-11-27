import React from 'react';
import {Pressable,Text,View} from 'react-native';

import {EmptyState,Label,ListGroup,ListRow,Muted,SearchField,ui} from './ui';
import {Avatar} from './workspace';
import {theme as t} from '../theme/tokens';
type Props={customers:{id:string;title:string;function?:unknown}[];selected:string;select:(id:string)=>void;query:string;search:(text:string)=>void};
export function CustomerPicker({customers,selected,select,query,search}:Props){
 const customer=customers.find(c=>c.id===selected);
 if(customer)return <View style={{gap:6}}><Label kind="callout" color={t.color.textSecondary}>Customer<Text style={{color:t.color.danger.fg}}> *</Text></Label><View style={[ui.panel,{flexDirection:'row',alignItems:'center',gap:t.space.md,borderColor:t.primary[200],backgroundColor:t.primary[50]}]}><Avatar name={customer.title} size={36}/><View style={ui.grow}><Label kind="title" lines={1}>{customer.title}</Label></View><Pressable accessibilityRole="button" accessibilityLabel="Change customer" onPress={()=>select('')} hitSlop={8}><Label kind="callout" color={t.primary[700]}>Change</Label></Pressable></View></View>;
 const matches=customers.filter(c=>c.title.toLowerCase().includes(query.toLowerCase()));
 return <View style={{gap:t.space.sm}}><Label kind="callout" color={t.color.textSecondary}>Which customer?</Label><SearchField label="Search customers" value={query} onChange={search}/>
  {matches.length?<ListGroup>{matches.slice(0,query?20:3).map(c=><ListRow key={c.id} left={<Avatar name={c.title} size={32}/>} title={c.title} subtitle={c.function?String(c.function):undefined} onPress={()=>select(c.id)}/>)}</ListGroup>:<EmptyState title="No matching customers"/>}
  {!query&&matches.length>3&&<Muted>Showing your 3 most recent customers. Search to find others.</Muted>}</View>;
}

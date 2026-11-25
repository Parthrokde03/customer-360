import React from 'react';
import {Button,Card,EmptyState,Label,SearchField} from './ui';
type Props={customers:{id:string;title:string}[];selected:string;select:(id:string)=>void;query:string;search:(text:string)=>void};
export function CustomerPicker({customers,selected,select,query,search}:Props){
 const customer=customers.find(c=>c.id===selected);
 if(customer)return <Card><Label kind="caption">Customer</Label><Label kind="title">{customer.title}</Label><Button title="Change customer" variant="ghost" onPress={()=>select('')}/></Card>;
 const matches=customers.filter(c=>c.title.toLowerCase().includes(query.toLowerCase()));
 return <><SearchField label="Find a customer" value={query} onChange={search}/>{matches.slice(0,20).map(c=><Button key={c.id} title={c.title} variant="secondary" onPress={()=>select(c.id)}/>)}{matches.length>20&&<Label kind="caption">Search to narrow the list.</Label>}{!matches.length&&<EmptyState title="No matching customers"/>}</>;
}

import {useEffect,useState} from 'react';
import { NativeModule,requireOptionalNativeModule } from 'expo';
import { AccessibilityInfo } from 'react-native';
type Events={connectivity:(event:{online:boolean})=>void};
class Device extends NativeModule<Events>{
 online!:()=>boolean;
 renderPdf!:(base64:string,index:number)=>Promise<{uri:string;pages:number}>;
}
export const device=requireOptionalNativeModule<Device>('WorkspaceDevice');
export function useOnline(){
 const [online,setOnline]=useState(()=>device?.online()??true);
 useEffect(()=>{const subscription=device?.addListener('connectivity',({online})=>setOnline(online));return ()=>subscription?.remove();},[]);
 return online;
}
export function useReducedMotion(){
 const [reduced,setReduced]=useState(true);
 useEffect(()=>{let active=true;AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active)setReduced(value);});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return ()=>{active=false;sub.remove();};},[]);
 return reduced;
}

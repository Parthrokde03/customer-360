'use client';
import {useState} from 'react';
import type {RecordItem} from '../db/schema';
export function FeedbackFields({record,members}:{record?:RecordItem|null;members:{email:string;name:string}[]}){
 const [required,setRequired]=useState(!!record?.requiresAction);
 return <details className="structured-feedback"><summary>Feedback details and follow-up action</summary><fieldset><legend>Customer feedback and follow-up</legend>{[['appreciation','Positive appreciation'],['concerns','Concerns / dissatisfaction'],['suggestions','Customer suggestions'],['expectations','New requirements / expectations'],['immediateAction','Immediate action needed']].map(([key,label])=><label className="form-label" key={key}>{label}<textarea name={key} defaultValue={String(record?.[key]||'')} className="form-textarea" rows={2}/></label>)}
 <p>Use consistent theme names to identify repeat feedback across meetings.</p>{[['concernTheme','Concern theme'],['improvementTheme','Improvement theme'],['appreciationTheme','Appreciation theme']].map(([key,label])=><label className="form-label" key={key}>{label}<input name={key} maxLength={200} defaultValue={String(record?.[key]||'')} className="form-input"/></label>)}
 <label><input type="checkbox" name="requiresAction" checked={required} onChange={e=>setRequired(e.target.checked)}/> Requires an assigned action</label>
 {required&&<><p>Saving creates one linked action. Manage subsequent progress in Action Tracker.</p><label className="form-label">Action description<input required name="actionDescription" defaultValue={String(record?.actionDescription||'')} className="form-input"/></label><label className="form-label">Action owner<select required name="actionOwnerEmail" defaultValue={String(record?.actionOwnerEmail||'')} className="form-select"><option value="">Select owner</option>{members.map(m=><option key={m.email} value={m.email}>{m.name}</option>)}</select></label><label className="form-label">Action due date<input required type="date" name="actionDue" defaultValue={String(record?.actionDue||'')} className="form-input"/></label></>}
 </fieldset></details>;
}

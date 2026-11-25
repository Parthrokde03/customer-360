export function formatDate(value:string){if(!value)return '';return new Date(value.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});}
export function dueLabel(due:string,today:string,closed=false){
 if(!due)return 'No due date';
 const days=Math.round((Date.parse(due)-Date.parse(today))/86400000);
 if(closed)return 'Due '+formatDate(due);
 if(days<0)return 'Overdue · Due '+formatDate(due);
 if(days===0)return 'Due today';
 return 'Due in '+days+(days===1?' day':' days');
}
export function captureValid(customer:string,summary:string){return Boolean(customer&&summary.trim());}

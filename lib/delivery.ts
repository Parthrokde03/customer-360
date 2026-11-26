export type DeliveryConfig={EMAIL_API_KEY?:string;EMAIL_FROM?:string;APP_URL?:string;EXPO_ACCESS_TOKEN?:string;SMTP_HOST?:string;SMTP_PORT?:string;SMTP_USER?:string;SMTP_PASS?:string};
/** Email can go through Resend (EMAIL_API_KEY) or any SMTP server such as Gmail with an app password. */
export const emailConfigured=(c:DeliveryConfig)=>!!c.EMAIL_FROM&&(!!c.EMAIL_API_KEY||(!!c.SMTP_HOST&&!!c.SMTP_USER&&!!c.SMTP_PASS));
export async function deliver(channel:string,id:string,email:string,pushToken:string|undefined,config:DeliveryConfig,request:typeof fetch=fetch) {
  // Deliberately omit customer names, feedback and other confidential content from lock-screen/email previews.
  const title='Customer 360 reminder';const text='You have a customer commitment or meeting that needs attention. Open Customer 360 to review your authorized notifications.';
  if(channel==='email') {
    if(!emailConfigured(config)) return {status:'unconfigured' as const};
    if(!config.EMAIL_API_KEY) {
      const {createTransport}=await import('nodemailer');
      const port=Number(config.SMTP_PORT)||465;
      const transport=createTransport({host:config.SMTP_HOST,port,secure:port===465,auth:{user:config.SMTP_USER,pass:config.SMTP_PASS},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:15000});
      const info=await transport.sendMail({from:config.EMAIL_FROM,to:email,subject:title,text:config.APP_URL?`${text}

${config.APP_URL}`:text,messageId:`<${id.replace(/[^A-Za-z0-9._-]/g,'.')}@customer360>`});
      if(!info.accepted?.length)throw Error('Email server did not accept the message.');
      return {status:'accepted' as const,providerId:info.messageId};
    }
    const r=await request('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${config.EMAIL_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':id},body:JSON.stringify({from:config.EMAIL_FROM,to:[email],subject:title,text}),signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw Error(`Email provider returned ${r.status}`);
    const result=await r.json() as {id?:string};if(!result.id)throw Error('Email provider did not acknowledge the request.');
    return {status:'accepted' as const,providerId:result.id};
  }
  if(!pushToken||!config.EXPO_ACCESS_TOKEN)return {status:'unconfigured' as const};
  const r=await request('https://exp.host/--/api/v2/push/send',{method:'POST',headers:{Authorization:`Bearer ${config.EXPO_ACCESS_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({to:pushToken,title,body:text,data:{screen:'notifications'},sound:'default'}),signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error(`Push provider returned ${r.status}`);
  const result=await r.json() as {data?:{status:string;id?:string;message?:string}};
  if(result.data?.status!=='ok'||!result.data.id)throw Error('Push provider rejected the notification.');
  return {status:'accepted' as const,providerId:result.data.id};
}

/** Sends a new member their sign-in details. Returns false when no email provider is configured. */
export async function sendInviteEmail(to:string,name:string,temporaryPassword:string,hours:number,invitedBy:string,config:DeliveryConfig,request:typeof fetch=fetch) {
  if(!emailConfigured(config)) return false;
  const subject='Your Customer 360 account';
  const text=`Hello ${name},

${invitedBy} has given you access to Customer 360 (Welspun GCC).

Sign in at: ${config.APP_URL||'your Customer 360 address'}
Email: ${to}
Temporary password: ${temporaryPassword}

This temporary password works once and expires in ${hours} hours. After signing in you will be asked to choose your own password.

If you were not expecting this email, you can ignore it.`;
  if(!config.EMAIL_API_KEY) {
    const {createTransport}=await import('nodemailer');
    const port=Number(config.SMTP_PORT)||465;
    const transport=createTransport({host:config.SMTP_HOST,port,secure:port===465,auth:{user:config.SMTP_USER,pass:config.SMTP_PASS},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:15000});
    const info=await transport.sendMail({from:config.EMAIL_FROM,to,subject,text});
    if(!info.accepted?.length)throw Error('Email server did not accept the message.');
    return true;
  }
  const r=await request('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${config.EMAIL_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:config.EMAIL_FROM,to:[to],subject,text}),signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error(`Email provider returned ${r.status}`);
  return true;
}

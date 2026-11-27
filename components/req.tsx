/** Field label text with a red asterisk when the field is mandatory. */
export function FieldLabel({children,required=true}:{children:React.ReactNode;required?:boolean}){
  return <span className="label-text">{children}{required&&<span className="req" aria-hidden="true"> *</span>}</span>;
}

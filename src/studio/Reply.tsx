import {Sparkles} from 'lucide-react'

// An assistant line in the design conversation.
export function Reply({children}:{children:React.ReactNode}){
 return <div className="dr-reply"><span><Sparkles size={15}/></span><div>{children}</div></div>
}

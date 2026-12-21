import {Button} from './components/Button'
import {Navigation,Confirmation} from './components/Overlay'
import {Comparison} from './components/Table'
import catalog from './catalog.json'
import './styles.css'

export type PartProps = {
  id: string
  label: string
  items?: { id: string, label: string, detail?: string }[]
  value?: string
  columns?: string[]
  rows?: { id: string, cells: string[] }[]
  disabled?: boolean
  busy?: boolean
  open?: boolean
  onAction: (type: 'activate' | 'navigate' | 'confirm' | 'cancel' | 'select', key?: string) => void
}

export function Part(props:PartProps){
  const item=catalog.items.find(x=>x.id===props.id)
  if(!item)return <div className="uid-parts" role="alert">등록되지 않은 부품입니다. {props.id}</div>
  const variant=Number(props.id.slice(-2))
  const Widget=item.family==='nav'?Navigation:item.family==='dialog'?Confirmation:item.family==='table'?Comparison:Button
  return <div className={'uid-parts up-'+item.family+' up-v'+variant} data-part={props.id} key={props.id}>
    <Widget {...props} variant={variant}/>
  </div>
}

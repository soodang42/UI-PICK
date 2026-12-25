import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'
import type {El,Screen} from '../src/types'

registerHooks({load(url,context,next){
 return /\.(css|webp)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {splitMenuLayers,sectionOf}=await import('../src/screens/social/menuLayers')
const {shiftedGroup}=await import('../src/edits/groups')
const {normalizeProject}=await import('../src/project/model')
const make=()=>makeProject('중고 전공책 거래 앱')
const old:Screen={id:'app-my',name:'내 정보',roles:['a'],elements:[
 {id:'head',type:'app-my-heading',variant:'2',label:'내 공간',action:'navigate',target:'app-settings'},
 {id:'profile',type:'app-my-identity',variant:'2',label:'다온',action:'demo'},
 {id:'links',type:'app-my-links',variant:'2',label:'활동',action:'navigate',target:'records',style:{tracking:1},platformStyle:{iOS:{width:92}}},
 {id:'account',type:'app-my-more',variant:'2',label:'나의 설정',action:'navigate',target:'app-settings'}
]}

test('legacy sections split once, keeping routes, edits and deletions',()=>{
 const p=make()
 const upgraded=normalizeProject({...p,screens:[...p.screens,old]})
 const elements=upgraded.screens.at(-1)!.elements
 assert.equal(new Set(elements.map(e=>e.id)).size,13)
 const cards=elements.filter(e=>sectionOf(e)==='activity')
 assert.deepEqual(cards.map(e=>e.label),['구매 내역','저장한 항목','메시지'])
 assert.deepEqual(cards.map(e=>e.target),['records','app-saved','app-inbox'])
 assert.equal(cards[0].id,'links')
 assert.equal(cards[1].platformStyle?.iOS?.width,92)
 assert.equal(elements.find(e=>e.id==='account')?.label,'나의 설정')
 assert.equal(elements.find(e=>e.id==='profile')?.label,'다온')
 cards[2].label='대화함'
 cards[2].style!.tracking=2
 assert.equal(cards[0].style?.tracking,1)
 elements.splice(elements.indexOf(cards[1]),1)
 const restored=normalizeProject(JSON.parse(JSON.stringify(upgraded)))
 assert.deepEqual(restored.screens.at(-1)?.elements.map(e=>[e.id,e.label]),elements.map(e=>[e.id,e.label]))
})

test('account destinations, locks and photo app labels survive migration',()=>{
 const p=makeProject('포토카드 교환 앱')
 const [screen]=splitMenuLayers(p,[{...old,elements:old.elements.map(el=>({...el,locked:true}))}],()=>crypto.randomUUID())
 assert.ok(screen.elements.every(e=>e.locked))
 assert.deepEqual(screen.elements.slice(-5).map(e=>e.label),['교환 현황','내 앨범','메시지','나의 설정','계정 전환'])
 assert.equal(screen.elements.at(-1)?.target,'app-login')
 assert.equal(screen.elements.at(-4)?.target,'app-collection')
})

test('switches are independent layers and grouped grid cells move together',()=>{
 const oldSwitch:El={type:'app-settings-switches',label:'대화 환경',action:'demo',variant:'2',id:'settings'}
 const [screen]=splitMenuLayers(make(),[{...old,elements:[oldSwitch]}],()=>crypto.randomUUID())
 const switches=screen.elements.filter(e=>sectionOf(e)==='preferences').map(e=>({...e,group:'a'}))
 assert.equal(switches.length,4)
 const moved=shiftedGroup(switches,switches[1],2,5,true)
 for(const e of switches)assert.deepEqual(moved?.get(e.id),{x:2,y:5})
})

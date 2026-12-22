import {clean,type Scene} from './model'
import {screenLayer} from './dom'
import {screenSvg} from './svg'
import {pluginCode} from './plugin'
export {prepareFigmaImages} from './photos'

export function figmaFiles(name:string,screens:{name:string;node:HTMLElement}[]):Record<string,string|Uint8Array>{
  if(!screens.length)throw Error('내보낼 화면이 없어요.')
  const title=clean(name).trim().slice(0,48)||'앱 화면'
  const plugin='UI PICK · '+title
  const files:Record<string,string|Uint8Array>={}
  const scene:Scene={screens:[],images:[]}
  for(const [index,screen] of screens.entries()){
    const number=String(index+1).padStart(2,'0')
    const label=clean(screen.name).trim().slice(0,52)||'화면'
    const frame=screenLayer(screen.node,number+' · '+label,scene.images)
    scene.screens.push(frame)
    const file=label.replace(/[\\/:*?"<>|]/g,'_').replace(/[. ]+$/,'')
    files['SVG/'+number+' '+(file||'화면')+'.svg']=screenSvg(frame,scene.images)
  }
  // A fresh development ID lets multiple local exports coexist. The package
  // does not claim a published Figma plugin ID or request network access.
  files['manifest.json']=JSON.stringify({
    name:plugin,id:'ui-pick-local-'+Date.now(),api:'1.0.0',main:'code.js',
    editorType:['figma'],documentAccess:'dynamic-page',networkAccess:{allowedDomains:['none']}
  },null,2)
  files['code.js']=pluginCode(scene)
  files['README.txt']=[
    title+' · 앱 화면 '+screens.length+'개',
    '',
    'Figma에서 글자와 레이어 편집하기',
    '1. ZIP을 풀고 manifest.json과 code.js를 같은 폴더에 그대로 두세요.',
    '2. Figma 데스크톱에서 디자인 파일을 열고 Plugins → Development → Import plugin from manifest…를 선택하세요.',
    '3. 압축을 푼 폴더에서 manifest.json을 고르세요.',
    '4. Plugins → Development에서 “'+plugin+'”을 실행하세요.',
    '5. 화면별 프레임이 현재 페이지에 추가돼요. Layers 패널에서 프레임을 펼쳐 글자, 도형, 아이콘과 사진을 편집하세요.',
    '   아래로 이어지는 내용은 스크롤 영역 프레임을 선택한 뒤 Clip content를 끄면 확인할 수 있어요.',
    '   다시 실행하면 새 프레임이 추가돼요. 가져오기를 취소하려면 바로 실행 취소를 누르세요.',
    '',
    '플러그인 ID 오류가 표시되면',
    'Plugins → Development → New plugin에서 Figma Design용 Run once 플러그인을 새 폴더에 만드세요.',
    '새 폴더의 manifest.json은 그대로 두고, 새 code.js만 압축에서 푼 code.js로 바꾼 뒤 새 플러그인을 실행하세요.',
    '',
    '개발 플러그인을 사용할 수 없다면',
    'SVG 폴더에서 필요한 파일을 골라 디자인 캔버스로 끌어오세요. 이 방식은 일부 글자가 윤곽선으로 바뀔 수 있어요.',
    '',
    '가져오기 전에 확인하세요',
    '• 이 파일에는 현재 앱 화면의 정적인 디자인만 담겨요. 버튼 동작, 카메라 영상, 폼에 입력한 값은 옮기지 않아요.',
    '• 줄바꿈이 있는 문구는 줄별로 편집할 수 있어요. 같은 글꼴이 없으면 대체 글꼴을 사용해요.',
    '• 복잡한 그림자, 필터, 그라데이션, 회전과 일부 아이콘은 원본과 다르게 표시될 수 있어요.',
    '• 플러그인은 네트워크 요청을 하지 않아요. 화면 문구와 이미지에 민감한 정보가 없는지 파일을 공유하기 전에 확인하세요.'
  ].join('\r\n')
  return files
}

import { frontage } from './hd-frontage.js'
import { bayDetail } from './bay-detail.js'
import { roadFinish } from './hd-roads.js'
import { streetscape } from './hd-streetscape.js'
import { jacksonvilleSky } from './hd-sky.js'
import { concreteFinish } from './hd-concrete.js'
import { trainFinish } from './hd-trains.js'
import { film } from './hd-film.js'
import { estuaryFinish } from './hd-water.js'
import { TextureLoader, RepeatWrapping } from 'three'

import { furniture } from './hd-furniture.js'
import { shelters } from './hd-shelters.js'
import { boxOffices } from './hd-box-office.js'
import { cafes } from './hd-cafes.js'
import { marina } from './hd-marina.js'
import { preloadCommuters } from './commuter.js'

async function streets(w) {
  const scan = await new TextureLoader().loadAsync('/asphalt-032.webp').catch(() => null)
  if (scan) {
    scan.wrapS = scan.wrapT = RepeatWrapping
    scan.anisotropy = 4
  }
  return roadFinish(w, scan)
}

export async function detailCity(w, geo) {
  const props = furniture()
  const [atmosphere, , ...layers] = await Promise.all([
    jacksonvilleSky(w),
    w.scale >= 5 || w.follow === 'train' || w.follow === 'traffic' ? preloadCommuters() : null,
    trainFinish(w),
    concreteFinish(w),
    estuaryFinish(w),
    streets(w),
    streetscape(w, geo),
    frontage(w, geo),
    bayDetail(w, geo),
    shelters(w, geo, props),
    boxOffices(w, geo, props),
    cafes(w, geo, props),
    marina(w, geo, props),
    w.loadHDBoats?.().then(() => w.updateHDBoats),
    w.cityCarsReady,
  ])
  return {
    update(camera) {
      atmosphere(camera)
      for (const update of layers) update?.(camera)
    },
    render: film(w),
  }
}

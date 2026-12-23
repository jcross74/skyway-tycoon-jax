import { accessCost, get, metrics, trainCost } from './game.js'
import { residents, residentMedia } from './residents.js'
import { namedStops } from './service-map.js'
import { levels, lockReason } from './metro.js'
import { icon } from './icons.js'
import { money, number } from './format.js'
import {
  hearings, choicesFor, hearingFor, requestFor, requestLevel, checksDay, duration, maximum,
  downtown, south, closureReply, meetsPledge, meetsRule, scoreReview, serviceSample,
} from './council.js'

const site = id => namedStops.get(id).name
const price = amount => money(amount).replace('.0K', 'K')
const fare = amount => '$' + amount.toFixed(2)
const date = day => new Date(Date.UTC(2027, 0, day + 1)).toLocaleDateString('en-US', {
  timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric',
})
const schedules = { weekdays: 'Weekdays', weekends: 'Sat & Sun', daily: 'Every day', game: 'Next home game' }
const units = { weekdays: 'weekday', weekends: 'weekend day', daily: 'day', game: 'home game' }

function terms(request) {
  if (request.target) return request.target
  const label = {
    fare: n => `Keep the fare at ${fare(n)} or less.`,
    riders: n => `Serve at least ${number(n)} riders at this stop.`,
    interval: n => `Keep trains within ${n} minutes of each other on average citywide.`,
    cost: n => `Keep operating costs at or below ${fare(n)} per ride citywide.`,
    upgrade: () => 'Upgrade the station.',
    fans: n => `Carry at least ${number(n)} fans from this stop.`,
    link: id => `Build a direct link to ${site(id)}.`,
    also: id => `Serve ${site(id)} too.`,
    count: n => `Serve ${n} named stops in this district.`,
  }
  return Object.entries(request.rules).map(([key, goal]) => label[key](goal)).join(' ')
}

export function councilLink(s, id, directory = false) {
  const choices = choicesFor(s, id)
  if (!choices.length) return ''
  const review = s.hearings[id]
  const request = review && requestFor(id, review.choice)
  const available = choices.map(key => requestFor(id, key))
  const status = review?.award != null ? (review.award ? price(review.award) + ' paid' : 'No grant awarded')
    : review?.start != null ? `Day ${review.days.length + 1} of ${duration(request, review.start)} · ${price(scoreReview(id, review).earned)} earned`
    : review ? `${request.name} · Open ${site(request.at)}`
    : (directory ? 'Up to ' : 'Public hearing · Up to ') + price(Math.max(...available.map(maximum)))
  const detail = directory && !review ? available.map(r => r.group).join(' · ') : ''
  const glyph = [downtown, south].includes(id) ? 'GraduationCap' : review?.award != null ? 'Check' : 'UsersRound'
  return `<button class="councilLink" data-action="council:${id}">${icon(glyph, 20)}
    <span>${hearings[id].name}<small>${status}</small>${detail ? `<small class="issues">${detail}</small>` : ''}</span>${icon('ChevronRight', 16)}</button>`
}

export const stationHearing = (s, stop) => councilLink(s, hearingFor(stop))
export const hearingsButton = () => `<button class="soft" data-action="hearings">${icon('UsersRound', 18)} All public hearings</button>`

export function councilList(s, signedOnly = false) {
  const active = Object.keys(s.hearings).filter(id => s.hearings[id].award === null)
  const featured = new Set([...active.slice(-2), ...(!signedOnly ? [downtown, south] : [])])
  return hearingsButton() + [...featured].map(id => councilLink(s, id)).join('')
}

export function hearingDirectory(s) {
  const ids = Object.keys(hearings).sort((a, b) => hearings[a].name.localeCompare(hearings[b].name))
  const open = ids.filter(id => !s.hearings[id] && choicesFor(s, id).length)
  const signed = ids.filter(id => s.hearings[id]?.award === null)
  const settled = ids.filter(id => s.hearings[id]?.award != null)
  const section = (name, list) => list.length
    ? `<h3>${name} · ${list.length}</h3><div class="hearingRows">${list.map(id => councilLink(s, id, true)).join('')}</div>` : ''
  const later = levels.map((_, i) => {
    if (i <= s.metroLevel) return ''
    const names = ids.filter(id => Math.min(...Object.values(hearings[id].requests).map(requestLevel)) === i)
    if (!names.length) return ''
    const previews = names.map(id => `<button class="futureHearing" data-action="council:${id}">
      ${hearings[id].name}${icon('ChevronRight', 16)}</button>`).join('')
    return `<div class="futureGroup"><strong>Tier ${i}</strong> · ${lockReason(i)}${previews}</div>`
  }).join('')
  return `<div class="body hearingDirectory">
    <p>Back one request per hearing. The council checks service at 7 PM and pays for the days you meet the terms.</p>
    ${section('Your commitments', signed)}${section('Open for comment', open)}${section('Council decisions', settled)}
    ${later ? `<h3>${icon('LockKeyhole', 17)} As the network grows</h3>${later}` : ''}
    <p class="fine">Local transit debates inspired these fictional hearings and grants.</p></div>`
}

function readings(request, sample) {
  if (!sample) return 'Station closed'
  const describe = {
    caught: n => `${n} of 120 aboard`,
    walk: n => `${n} min walk · ${n <= 4 ? '5:25 bus' : '6:25 bus'}`,
    fare: n => fare(n) + ' fare',
    interval: n => n + ' min apart',
    left: n => number(n) + ' left behind',
    riders: n => number(n) + ' riders',
    fans: n => number(n) + ' fans',
    cost: n => fare(n) + ' per trip',
    count: n => n + ' stops open',
    link: ok => ok ? 'Direct link' : 'No direct link',
    also: ok => site(request.rules.also) + (ok ? ' open' : ' closed'),
    upgrade: ok => ok ? 'Upgraded' : 'No upgrade',
  }
  return Object.keys(request.rules).map(key => describe[key](sample[key])).join(' · ')
}

function forecast(city, id, choice) {
  const request = requestFor(id, choice)
  let day = city.day
  while (!checksDay(request, day)) day++
  const model = metrics({ ...city, day })
  const sample = serviceSample(city, model, id, choice)
  const failed = Object.keys(request.rules).filter(key => !meetsRule(key, request.rules[key], sample))
  const station = get(city, request.at)
  let action = 'station', label = 'View station', tip = ''
  if (failed.includes('link') || failed.includes('also')) {
    const link = failed.includes('link')
    action = link ? 'link' : 'other'
    const name = site(link ? request.rules.link : request.rules.also)
    label = link ? 'Connect to ' + name : 'Plan ' + name
    tip = link ? `Build a direct link between ${station.name} and ${name}.` : `Open ${name} as well so riders can use both stops.`
  } else if (failed.includes('count')) {
    action = 'district'
    label = 'Plan the next stop'
    tip = 'Open the remaining Intracoastal stations along Beach Boulevard.'
  } else if (failed.includes('fare')) {
    action = 'money'
    label = 'Adjust fare'
    tip = `Lower the citywide fare to ${fare(request.rules.fare)} or less in Finances.`
  } else if (!station.upgraded && failed.some(key => ['caught', 'walk', 'upgrade'].includes(key))) {
    label = 'View station upgrade'
    tip = request.change || `Upgrade ${station.name} for ${price(accessCost)} to add elevators and shelter.`
  } else if (failed.includes('cost')) {
    action = 'money'
    label = 'Review finances'
    tip = 'A lower fare can bring more people aboard and spread operating costs over more rides.'
  } else if (request.rules.interval || failed.length) {
    action = 'trains'
    label = 'Manage trains'
    if (city.trains < 40) {
      const extra = metrics({ ...city, day, trains: city.trains + 1 })
      const improved = serviceSample(city, extra, id, choice)
      if (request.rules.interval) tip = `One more train (${price(trainCost)}) brings the average interval to ${extra.wait} min with ${number(extra.unserved)} riders left behind.`
      else if (request.rules.fans) tip = `With one more train (${price(trainCost)}), you could carry ${number(improved.fans)} fans.`
      else if (request.rules.caught) tip = `One more train (${price(trainCost)}) would get ${improved.caught} students aboard.`
      else tip = `One more train (${price(trainCost)}) would serve ${number(improved.riders)} riders at this stop.`
    } else tip = 'Your fleet has reached its 40-train limit.'
    if (!station.upgraded && failed.some(key => key === 'fans' || key === 'riders') && !model.unserved) {
      label = 'View station upgrade'
      action = 'station'
      tip = `An upgrade at ${station.name} costs ${price(accessCost)} and attracts more riders.`
    }
  } else if (choice === 'access' && station.upgraded) {
    tip = id === south ? 'The shortcut is open.' : 'The 6:58 train is scheduled.'
  }
  const pass = !failed.length
  const html = `<div class="outlook" aria-live="polite">
    <strong>${date(day)} forecast</strong><b class="${pass ? 'meets' : 'misses'}">${pass ? 'Meets target' : 'Falls short'}</b>
    <span>${readings(request, sample)}</span>${tip ? `<p>${tip}</p>` : ''}</div>`
  return { html, action, label }
}

function description(request) {
  return `<span class="conditions"><strong>${site(request.at)} · ${schedules[request.days]}</strong>${terms(request)}</span>`
}

function testimony(id, key, take, text, option) {
  const speaker = id + '/' + key
  const { name, role } = residents[speaker]
  const r = requestFor(id, key)
  const title = `<span class="residentIdentity"><span class="residentName">${name}</span>
    <span class="residentRole">${role}</span>
    <span class="residentGroup">${r.group}</span></span>`
  const line = `${title}<q>${text}</q>`
  return `<div class="resident" data-speaker="${speaker}" data-take="${take}">
    <button type="button" class="residentPlay" aria-label="Listen to ${name}">
      <img class="residentPortrait" src="${residentMedia(speaker, take).base}.webp" alt="">
      <span class="speakerBadge">${icon('Play', 15)}${icon('Pause', 15)}${icon('RotateCcw', 15)}</span>
    </button>
    ${option ? `<button data-action="choose:${key}" aria-pressed="${option.selected}" class="petition" ${option.locked ? 'disabled' : ''}>
        ${line}
        <span class="offer"><span class="petitionName">${r.name}<b>${price(maximum(r))}</b></span>
        ${description(r)}${option.reason ? `<span class="lockedTerms">${option.reason}</span>` : ''}</span>
      </button>` : `<div class="residentReply">${line}</div>`}
    </div>`
}

function hearingBallot(s, u, id) {
  const choice = u.pledgeChoice
  const request = requestFor(id, choice)
  const preview = !request
  const built = request && get(s, request.at)
  const quote = u.councilQuote
  const city = built ? s : quote?.next
  const choices = Object.entries(hearings[id].requests).map(([key, r]) => {
    const level = requestLevel(r)
    const locked = level > s.metroLevel
    return testimony(id, key, 'quote', r.quote, {
      selected: choice === key, locked, reason: locked && !preview ? lockReason(level) : '',
    })
  }).join('')
  if (preview) {
    const level = Math.min(...Object.values(hearings[id].requests).map(requestLevel))
    return `<p>${hearings[id].intro}</p>
      <h3>Proposals for tier ${level}</h3>
      <div class="petitions previewOnly">${choices}</div>
      <p class="fundingTerms">To back a request, reach ${number(levels[level].riders)} riders in a day and collect ${price(levels[level].fares)} in total fares.</p>
      <button class="primary" data-action="hearingMap">${icon('Map', 18)} View expansion route</button>`
  }
  const action = built ? 'Start the review' : 'Back this request'
  const payment = request.days === 'game'
    ? `The council pays ${price(request.rate)} if you qualify at the next Jaguars home game.`
    : `The council pays ${price(request.rate)} per qualifying ${units[request.days]} after seven days.`
  const start = built ? 'The review starts today. Your choice will be final.'
    : `You can change your choice until ${site(request.at)} opens.`
  const estimate = !built && city
    ? `<p class="routeEstimate">${quote.sections > 1 ? quote.sections + ' sections to ' : 'Build to '}${site(request.at)} · ${price(quote.price)}</p>` : ''
  return `<p>${hearings[id].intro}</p>
    <h3>Which request will you back?</h3>
    <div class="petitions">${choices}</div>
    ${estimate}
    ${city ? forecast(city, id, choice).html : '<p>Plan a clear route to see a service forecast.</p>'}
    <p class="fundingTerms">${payment} ${start}</p>
    <button class="primary" data-action="pledge">${action}${icon('ArrowRight', 18)}</button>`
}

function reviewTable(id, review) {
  const { days, start, choice } = review
  const request = requestFor(id, choice)
  let rows = ''
  for (let i = 0; i < duration(request, start); i++) {
    if (!checksDay(request, start + i)) continue
    const recorded = i < days.length
    const sample = days[i]
    const pass = recorded && meetsPledge(id, choice, sample)
    rows += `<tr><th scope="row">${date(start + i)}</th>
      <td>${recorded ? readings(request, sample) : 'Awaiting service'}</td>
      <td class="${!recorded ? '' : pass ? 'meets' : 'misses'}">${recorded ? price(pass ? request.rate : 0) : '—'}</td></tr>`
  }
  return `<table class="checks" aria-label="Service and funding record"><tbody>${rows}</tbody></table>`
}

function decision(id, review) {
  const request = requestFor(id, review.choice)
  const { passed, checked } = scoreReview(id, review)
  const days = review.days.filter((_, i) => checksDay(request, review.start + i))
  const open = days.filter(Boolean)
  const summary = request.days === 'game' ? (passed ? 'You met the game-day pledge.' : 'You missed the game-day pledge.')
    : `${passed} of ${checked} ${units[request.days]}s qualified.`
  let evidence = ''
  if (id === downtown) evidence = `Students made ${open.reduce((sum, row) => sum + row.caught, 0)} of 600 evening trips.`
  if (id === south) evidence = `Riders could make the 5:25 bus on ${open.filter(row => row.walk <= 4).length} of five weekdays.`
  const [take, reply] = passed === checked ? ['reply', request.reply]
    : days.includes(null) ? ['closed', closureReply]
    : request.capacityMiss && open.some(row => row.left) ? ['capacity', request.capacityMiss]
    : request.fareMiss && open.some(row => row.fare > request.rules.fare) ? ['fare', request.fareMiss]
    : ['missed', request.missed]
  return `<div class="decision" role="status">
    <strong class="award">${review.award ? price(review.award) + ' paid' : 'No grant awarded'}</strong>
    <p>${summary} ${evidence}</p>
    ${testimony(id, review.choice, take, reply)}
    </div>`
}

function reviewControls(s, id, choice, finished) {
  if (finished) return '<p>All checks are in. Run service through the end of the review to receive the decision.</p>'
  const request = requestFor(id, choice)
  const { html, action, label } = get(s, request.at) ? forecast(s, id, choice)
    : { html: '<p>The station is closed. Reopen it to qualify for the remaining checks.</p>', action: 'route', label: 'Rebuild station' }
  return `${html}<button class="soft" data-action="councilGo:${action}">${label} ${icon('ArrowRight', 16)}</button>`
}

function serviceReview(s, id, review) {
  const { award, choice, start } = review
  const score = scoreReview(id, review)
  const request = requestFor(id, choice)
  const running = award === null
  const end = start + duration(request, start) - 1
  return `<h3>${request.name} · ${price(request.rate)} per ${units[request.days]}</h3>
    ${description(request)}
    ${running ? `<p><strong>${price(score.earned)} earned so far.</strong> Council pays ${date(end)} at 7 PM.</p>` : decision(id, review)}
    ${reviewTable(id, review)}
    ${running ? `${reviewControls(s, id, choice, score.checked === maximum(request) / request.rate)}
      <button class="primary" data-action="councilGo:play">${icon('CirclePlay', 18)} Run service at 8×</button>`
    : '<button class="primary" data-action="dismiss">Return to the city</button>'}`
}

export function councilDialog(s, u) {
  const id = u.hearingId
  const review = s.hearings[id]
  const active = review?.start != null
  const label = !u.pledgeChoice ? 'Hearing preview' : !active ? 'Public hearing' : review.award !== null ? 'Council decision'
    : `Service review · Day ${review.days.length + 1} of ${duration(requestFor(id, review.choice), review.start)}`
  return `<div class="hearingArt landscape ${hearings[id].scene}">
      <span>${label}</span><h2>${hearings[id].name}</h2>
      ${!active || review.award !== null ? `<button class="residentMute" aria-label="Mute residents">${icon('Volume2', 19)}${icon('VolumeX', 19)}</button>` : ''}
      <button class="close" data-action="dismiss" aria-label="Close hearing">${icon('X', 18)}</button>
    </div>
    <div class="body hearingBody">${active ? serviceReview(s, id, review) : hearingBallot(s, u, id)}</div>`
}

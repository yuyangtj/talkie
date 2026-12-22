import {speechClock} from '../packages/lip-sync/index.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
test('without boundaries, rate alone drives the clock',()=>{
 const clock=speechClock(.8)
 assert.equal(clock.read(2),1.6)
 assert.equal(clock.read(2),1.6)
 assert.throws(()=>speechClock(0))
})
test('slow speech reduces drift without rewinding or accepting stale boundaries',()=>{
 const clock=speechClock()
 clock.anchor(0,0)
 const before=clock.read(.6)
 clock.anchor(.6,.4)
 clock.anchor(.6,0)
 assert.equal(clock.read(.6),before)
 assert.ok(clock.read(.61)>before)
 assert.ok(Math.abs(clock.read(1.2)-.8)<.2)
})
test('early boundaries speed up future frames without a jump',()=>{
 const clock=speechClock()
 clock.anchor(.25,.5)
 assert.equal(clock.read(.25),.25)
 assert.ok(clock.read(.35)>.35)
})

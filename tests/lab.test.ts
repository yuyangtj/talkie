import {benchmark} from '../apps/lab/metrics.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
test('one continuous closure counts once and scores its onset',()=>{
 const a={start:0,end:.25,pose:'closed'} as const
 assert.deepEqual(benchmark([a,{...a,start:.25,end:.5}],[{...a,start:.1}]),{count:1,mean:100,max:100})
 assert.equal(benchmark([], [a]),null)
})

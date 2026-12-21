import {describe,it,expect} from 'vitest';
import {initialProject} from '../src/model';
import {analyse} from '../src/engine';
import {optimise} from '../src/optimizer';
import {invokeTool,analyseDesign,optimiseTrack,validateProject,toolDefinitions} from '../src/agent-api';
describe('Agent interface',()=>{
 it('matches shared analysis and returns equations, assumptions and rates',()=>{
  const p=initialProject();p.traffic[0].axle=25;p.ground.subgradeK=40;
  const result=analyseDesign(p);
  expect(result.analysis).toEqual(analyse(p));
  expect(result.equations.length).toBeGreaterThan(5);
  expect(result.equations.some(e=>e.parameters.length>0)).toBe(true);
  expect(result.unitRates.length).toBeGreaterThan(8);
 });
 it('validates project and grid separately',()=>{
  expect(validateProject({}).valid).toBe(false);
  const p=initialProject();expect(validateProject(p).searchValid).toBe(true);
  p.search.spacingStep=0;expect(validateProject(p)).toMatchObject({valid:true,searchValid:false});
 });
 it('selects same optimum with audited calculations',()=>{
  const p=initialProject();p.search.spacingMax=600;p.search.ballastMax=250;p.search.cappingMax=150;p.search.fillMax=100;
  const expected=optimise(p);const result=optimiseTrack(p,'capital',true);
  expect(result.selected).toEqual(expected.bestCapital);expect(result.search.feasible).toEqual(expected.feasible);
  expect(result.result?.analysis.configuration).toEqual(expected.bestCapital?.design);
 });
 it('does not select a failing design',()=>{
  const p=initialProject();p.criteria.railStress=.00001;p.search.spacingMax=550;p.search.ballastMax=200;p.search.cappingMax=100;p.search.fillMax=0;
  const r=optimiseTrack(p);expect(r.selected).toBeNull();expect(r.result).toBeNull();expect(r.status).toBe('no_feasible_candidate');
 });
 it('publishes named tools and rejects unknown tool',()=>{
  expect(toolDefinitions.every(x=>x.inputSchema.type==='object')).toBe(true);
  expect(invokeTool('get_example_project')).toEqual(initialProject());
  expect(()=>invokeTool('unknown')).toThrow();
 });
});

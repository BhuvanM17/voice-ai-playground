import test from "node:test";
import assert from "node:assert/strict";
import {agents,newSession,startSession,turn,endSession} from "../engine.js";
for(const key of Object.keys(agents)){
 test(key+" sample captures all 5 fields",()=>{let s=startSession(newSession(key));for(const answer of agents[key].sample)s=turn(s,answer);assert.equal(Object.keys(s.fields).length,5);assert.equal(s.status,agents[key].success);assert.equal(s.active,false);assert.equal(s.messages.length,11)});
}
test("invalid team count is retried",()=>{let s=startSession(newSession("sales"));s=turn(s,"My name is Ravi");s=turn(s,"Whitefield");s=turn(s,"zero");assert.equal(s.fields.team,undefined);assert.match(s.messages.at(-1).text,/many people/);});
test("correction does not consume next question",()=>{let s=startSession(newSession("sales"));s=turn(s,"I'm Ravi");s=turn(s,"Change my name to Rohan");assert.equal(s.fields.name,"Rohan");assert.equal(s.fields.location,undefined)});
test("opt out and human request end the conversation",()=>{let s=startSession(newSession("sales"));assert.equal(turn(s,"Not interested").status,"Not interested");assert.equal(turn(s,"Talk to a human").status,"Human follow-up");assert.equal(endSession(s).status,"Ended by caller")});
test("model extraction validated",()=>{let s=startSession(newSession("sales"));s=turn(s,"My name is Ravi, looking in Jayanagar", {name:"Ravi",location:"Jayanagar",team:"0",unknown:"x"});assert.equal(s.fields.name,"Ravi");assert.equal(s.fields.location,"Jayanagar");assert.equal(s.fields.team,undefined);assert.equal(s.fields.unknown,undefined)});

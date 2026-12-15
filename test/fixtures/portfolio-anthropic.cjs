'use strict';

const assert=require('node:assert/strict');
const https=require('node:https');
const {Readable,Writable}=require('node:stream');

// Intercept only the provider connection. The application still builds the
// actual HTTPS request body, decodes the response and renders its own advice.
function mockPortfolioAnthropic(mock, respond) {
  return mock.method(https,'request',(options,onResponse)=>{
    assert.equal(options.hostname,'api.anthropic.com');
    assert.equal(options.path,'/v1/messages');
    assert.equal(options.method,'POST');
    const request=new Writable({
      write(chunk,encoding,done){
        try{
          const reply=respond(JSON.parse(chunk.toString('utf8')));
          const response=Readable.from([Buffer.from(reply.body,'utf8')]);
          response.statusCode=reply.status??200;
          response.headers={'request-id':reply.requestId??'req_rc3_fixture'};
          onResponse(response);
          done();
        }catch(error){
          done(error);
        }
      }
    });
    request.setTimeout=()=>request;
    return request;
  });
}

function selectionEnvelope(selections) {
  return {
    model:'claude-sonnet-4-6',
    stop_reason:'end_turn',
    content:[{type:'text',text:JSON.stringify({schemaVersion:'1.0',selections})}],
    usage:{input_tokens:90,output_tokens:20}
  };
}

module.exports={mockPortfolioAnthropic,selectionEnvelope};

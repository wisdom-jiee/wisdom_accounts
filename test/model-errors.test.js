const {test} = require('node:test');
const assert = require('node:assert/strict');
const OpenAI = require('openai');
const service = require('../model-service')(__dirname);
const config = {baseURL:'http://127.0.0.1:12345/v1', model:'mock', apiKey:'mock-secret'};

test('model errors distinguish provider failures without exposing raw responses', async t => {
 let response;
 t.mock.method(global, 'fetch', async () => response());
 for (const [status, error, expected] of [
  [429, {message:'Upstream rate limit exceeded, please retry later'}, /上游服务限流/],
  [429, {type:'insufficient_quota'}, /额度不足/],
  [429, {code:'rate_limit_exceeded'}, /模型服务限流/],
  [402, {message:'Payment required'}, /余额/],
  [403, {message:'用户额度不足'}, /额度不足/],
  [401, {message:'invalid api key mock-secret'}, /认证失败/],
  [403, {message:'Forbidden'}, /访问权限/],
  [504, {message:'timeout'}, /服务响应超时/],
  [200, {code:'insufficient_balance'}, /余额/],
 ]) {
  response = () => Response.json({error}, {status});
  await assert.rejects(service.test(config), err => {
   assert.match(err.message, expected);
   assert.doesNotMatch(err.message, /mock-secret/);
   return true;
  });
 }
 response = () => {throw new TypeError('fetch failed')};
 await assert.rejects(service.test(config), /网络异常/);
 for (const body of ['invalid JSON', '{}', '{"choices":[{"message":{"content":" "}}]}']) {
  response = () => new Response(body, {headers:{'Content-Type':'application/json'}});
  await assert.rejects(service.test(config), /模型返回格式无效/);
 }
});

test('90 second deadline and SDK timeout are distinct from network failures', async t => {
 const controller = new AbortController();
 let deadline;
 t.mock.method(AbortSignal, 'timeout', ms => {
  deadline = ms;
  return controller.signal;
 });
 const create = t.mock.method(OpenAI.Chat.Completions.prototype, 'create', async function() {
  assert.equal(this._client.timeout, 90000);
  throw new OpenAI.APIConnectionTimeoutError();
 });
 await assert.rejects(service.test(config), /模型请求超时（90 秒）/);
 assert.equal(deadline, 90000);
 create.mock.mockImplementation(async () => {
  controller.abort(new DOMException('Deadline exceeded', 'TimeoutError'));
  throw new OpenAI.APIUserAbortError();
 });
 await assert.rejects(service.test(config), /模型请求超时（90 秒）/);
});

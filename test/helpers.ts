import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { SeedService } from '../src/seed/seed.service';

export const PW = 'Demo12345';
export async function makeApp(override?: (b: ReturnType<typeof Test.createTestingModule>) => void): Promise<INestApplication> {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  override?.(builder);
  const app = (await builder.compile()).createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
  return app;
}
export const reseed = (app: INestApplication) => app.get(SeedService, { strict: false }).run();
export const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

export class Api {
  constructor(public app: INestApplication) {}
  http() { return request(this.app.getHttpServer()); }
  async login(email: string, password = PW): Promise<string> {
    const r = await this.http().post('/api/auth/login').send({ email, password }).expect(200);
    return r.body.data.accessToken;
  }
  async register(email: string) {
    const r = await this.http().post('/api/auth/register').send({ fullName: 'Test User', email, password: PW }).expect(201);
    return { user: r.body.data, token: await this.login(email) };
  }
  newRequest(token: string, over: Record<string, unknown> = {}) {
    return this.http().post('/api/requests').set(auth(token)).send({
      title: 'Broken light in corridor',
      description: 'The corridor light on the third floor flickers constantly and sometimes goes dark.',
      categoryId: 1, building: 'Main Block', room: '301', priority: 'MEDIUM', ...over,
    });
  }
  act(token: string, id: number, action: string, body: object = {}) {
    return this.http().post(`/api/requests/${id}/${action}`).set(auth(token)).send(body);
  }
  async details(token: string, id: number) {
    return (await this.http().get(`/api/requests/${id}`).set(auth(token)).expect(200)).body.data;
  }
}
export const NOTE = 'Replaced the faulty component and tested it.';

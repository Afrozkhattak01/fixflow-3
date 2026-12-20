import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { RequestStatus } from '../../common/enums';
import { RequestEntity } from './request.entity';
import { UserEntity } from './user.entity';

@Entity('history')
@Index(['requestId', 'at', 'id'])
export class HistoryEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  requestId: number;

  @Column({ type: 'enum', enum: RequestStatus, enumName: 'fixflow_request_status', nullable: true })
  oldStatus: RequestStatus | null;

  @Column({ type: 'enum', enum: RequestStatus, enumName: 'fixflow_request_status' })
  newStatus: RequestStatus;

  @Column()
  actorId: number;

  @Column({ type: 'timestamptz' })
  at: Date;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @ManyToOne(() => RequestEntity, request => request.history)
  @JoinColumn({ name: 'requestId' })
  request: RequestEntity;

  @ManyToOne(() => UserEntity, user => user.historyEntries)
  @JoinColumn({ name: 'actorId' })
  actor: UserEntity;
}

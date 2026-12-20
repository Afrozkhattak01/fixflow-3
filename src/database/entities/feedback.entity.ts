import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Check,
  Index,
} from 'typeorm';
import { RequestEntity } from './request.entity';
import { UserEntity } from './user.entity';

@Entity('feedback')
@Unique(['requestId'])
@Check('"rating" >= 1 AND "rating" <= 5')
@Index(['technicianId'])
export class FeedbackEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  requestId: number;

  @Column()
  requesterId: number;

  @Column()
  technicianId: number;

  @Column({ type: 'int' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => RequestEntity, request => request.feedback)
  @JoinColumn({ name: 'requestId' })
  request: RequestEntity;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'requesterId' })
  requester: UserEntity;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'technicianId' })
  technician: UserEntity;
}

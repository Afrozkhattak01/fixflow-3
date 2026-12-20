import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { RequestEntity } from './request.entity';
import { UserEntity } from './user.entity';

@Entity('assignments')
@Index(['requestId'])
@Index(['technicianId'])
@Index('IDX_assignments_active_request', ['requestId'], {
  unique: true,
  where: '"endedAt" IS NULL',
})
export class AssignmentEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  requestId: number;

  @Column()
  technicianId: number;

  @Column()
  assignedById: number;

  @Column({ type: 'timestamptz' })
  assignedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  endedAt: Date | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  endReason: string | null;

  @ManyToOne(() => RequestEntity, request => request.assignments)
  @JoinColumn({ name: 'requestId' })
  request: RequestEntity;

  @ManyToOne(() => UserEntity, user => user.assignments)
  @JoinColumn({ name: 'technicianId' })
  technician: UserEntity;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'assignedById' })
  assignedBy: UserEntity;
}

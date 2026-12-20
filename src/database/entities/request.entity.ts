import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  Index,
} from 'typeorm';
import { Priority, RequestStatus } from '../../common/enums';
import { UserEntity } from './user.entity';
import { CategoryEntity } from './category.entity';
import { AssignmentEntity } from './assignment.entity';
import { HistoryEntity } from './history.entity';
import { FeedbackEntity } from './feedback.entity';

@Entity('requests')
@Index(['requesterId', 'status'])
@Index(['assignedTechnicianId', 'status'])
@Index(['categoryId'])
@Index(['createdAt', 'id'])
export class RequestEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'int' })
  categoryId: number;

  @Column({ type: 'varchar', length: 100 })
  building: string;

  @Column({ type: 'varchar', length: 50 })
  room: string;

  @Column({ type: 'enum', enum: Priority, enumName: 'fixflow_priority' })
  priority: Priority;

  @Column({ type: 'enum', enum: RequestStatus, enumName: 'fixflow_request_status' })
  status: RequestStatus;

  @Column({ type: 'int' })
  requesterId: number;

  @Column({ type: 'int', nullable: true })
  assignedTechnicianId: number | null;

  @Column({ type: 'int', nullable: true })
  resolvedByTechnicianId: number | null;

  @Column({ type: 'text', nullable: true })
  resolutionNote: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => UserEntity, user => user.submittedRequests)
  @JoinColumn({ name: 'requesterId' })
  requester: UserEntity;

  @ManyToOne(() => UserEntity, user => user.assignedRequests, { nullable: true })
  @JoinColumn({ name: 'assignedTechnicianId' })
  assignedTechnician: UserEntity | null;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'resolvedByTechnicianId' })
  resolvedByTechnician: UserEntity | null;

  @ManyToOne(() => CategoryEntity, category => category.requests)
  @JoinColumn({ name: 'categoryId' })
  category: CategoryEntity;

  @OneToMany(() => AssignmentEntity, assignment => assignment.request)
  assignments: AssignmentEntity[];

  @OneToMany(() => HistoryEntity, history => history.request)
  history: HistoryEntity[];

  @OneToMany(() => FeedbackEntity, feedback => feedback.request)
  feedback: FeedbackEntity[];
}

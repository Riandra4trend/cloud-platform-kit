# Runbook: restore drill

A restore that has never been rehearsed is a hope, not a plan. This runbook lists what each failure tier can recover, the recovery point and recovery time the configuration allows, and the drill that turns those design values into measured ones. No drill has been run yet, so every "measured" cell is empty.

## Tiers

The RPO column is what the synthesized configuration allows. RTO is not promised anywhere in the kit: the column shows what the mechanism involves, and the owner fills in an objective after the first measured drill.

| Tier | Failure | Recovery mechanism | RPO by design | RTO | Measured RPO | Measured RTO |
|---|---|---|---|---|---|---|
| 0 | A task or a zone stops serving | ECS replaces tasks; tasks spread across three zones behind the load balancer health check | None: the service keeps no state | In-flight requests to the failed task fail; new tasks start without a person | | |
| 1 | The production database instance or its zone fails | Multi-AZ synchronous standby with automatic failover (production only) | Zero: the standby is synchronous | Failover time, which AWS documents as typically 60 to 120 seconds, plus client reconnects | | |
| 2 | The application or an operator writes bad data | Point-in-time restore to a new instance, then a switch | The restore time you choose; automated backups make every second restorable up to the latest restorable time, usually about five minutes behind | Restore time plus the switch and the data reconciliation | | |
| 3 | The database instance is deleted or unrecoverable | Point-in-time restore or the final snapshot; production instances are retained and protected from deletion | As tier 2 | As tier 2 | | |
| 4 | The Jakarta region is unavailable | Without the recovery profile: none, data returns when the region does. With it: the daily copy in the recovery vault | Up to 24 hours plus the copy time (one backup a day at 19:30 UTC) | Bootstrap, deploy the stacks and restore the copy in the approved recovery region | | |

Retention by environment: automated backups keep 7 days in dev and staging and 35 days in production. The cross-region copy, when enabled, keeps 35 days and its vault lock refuses deletion before that.

## Drill: point-in-time restore (tiers 2 and 3)

Run it in staging every quarter and after any change to the data stack. It never touches the instance that serves traffic.

1. Record the start time and pick a restore time a few minutes in the past. Read the latest restorable time:

   ```sh
   aws rds describe-db-instances --db-instance-identifier cpk-staging-postgres \
     --query "DBInstances[0].[LatestRestorableTime,DBSubnetGroup.DBSubnetGroupName,VpcSecurityGroups[0].VpcSecurityGroupId]"
   ```

2. Restore to a new instance in the same isolated subnets and security group. The data key is used automatically, because a point-in-time restore stays in the source region:

   ```sh
   aws rds restore-db-instance-to-point-in-time \
     --source-db-instance-identifier cpk-staging-postgres \
     --target-db-instance-identifier cpk-staging-postgres-drill \
     --restore-time <restore-time-utc> \
     --db-subnet-group-name <subnet-group> \
     --vpc-security-group-ids <security-group> \
     --no-publicly-accessible \
     --tags Key=Project,Value=cloud-platform-kit Key=Environment,Value=staging Key=Purpose,Value=restore-drill
   aws rds wait db-instance-available --db-instance-identifier cpk-staging-postgres-drill
   ```

3. Record the time the instance became available. The recovery time of this tier is that moment minus the start time, plus the switch you would make in an incident
4. Verify the copy from inside the VPC. The kit has no bastion and ECS Exec is off, and the task takes `DB_HOST` from the database secret, so register a drill revision of the task definition with `DB_HOST` set to the drill endpoint, run it once in the private subnets and check that `/ready` reports the database `up`. A data check (row counts or checksums on known tables) needs a SQL client inside the VPC; record how you ran it
5. If password rotation ran after the restore time, the drill instance has the older password. Use the secret's `AWSPREVIOUS` version or reset the master password on the drill instance
6. Delete the drill instance:

   ```sh
   aws rds delete-db-instance --db-instance-identifier cpk-staging-postgres-drill \
     --skip-final-snapshot --delete-automated-backups
   ```

7. Write the measured RPO (failure time minus restore time) and RTO into the tier table above, with the date, the environment and the database size

## Drill: recovery copy (tier 4)

Only when the recovery profile is on and the region is approved.

1. List the recovery points in the recovery vault:

   ```sh
   aws backup list-recovery-points-by-backup-vault --region <recovery-region> \
     --backup-vault-name cpk-prod-recovery
   ```

2. Read the restore metadata of the newest point, then start a restore into a drill instance in the recovery region with the backup role (`BackupRole` in the data stack; IAM roles are global):

   ```sh
   aws backup get-recovery-point-restore-metadata --region <recovery-region> \
     --backup-vault-name cpk-prod-recovery --recovery-point-arn <recovery-point-arn>
   aws backup start-restore-job --region <recovery-region> \
     --recovery-point-arn <recovery-point-arn> --iam-role-arn <backup-role-arn> \
     --metadata file://restore-metadata.json
   ```

   Edit the metadata first: a new `DBInstanceIdentifier`, and a subnet group and security group that exist in the recovery region. The kit does not create a VPC there, so a real regional recovery deploys the network stack in that region first

3. Measure from the start of the restore job to an available instance, then delete the drill instance and record the result in the tier table

## Switching the service to a restored instance

In an incident, after the drill steps above:

1. Stop writes: scale the service to zero tasks or put the load balancer behind a maintenance response
2. Rename the damaged instance (for example `cpk-prod-postgres-damaged`), then rename the restored instance to `cpk-prod-postgres`. The endpoint name follows the identifier, so the secret's `host` value stays correct
3. Scale the service back and watch the composite SLO alarms
4. Bring CloudFormation back in line: the stack still tracks the original resource, so run `cdk diff` and resolve the drift before the next deployment. This step has not been rehearsed; plan time for it

Keep the damaged instance until the data has been reconciled. Production instances are retained by policy, so nothing is deleted by accident during the switch.

<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Challenge;
use Illuminate\Database\Seeder;

class ChallengeSeeder extends Seeder
{
    public function run(): void
    {
        $ha = Category::firstOrCreate(
            ['slug' => 'high-availability-failover'],
            [
                'name' => 'High Availability & Failover',
                'description' => 'Eliminate single-node and single-region bottlenecks with redundancy and automated failover.',
            ]
        );

        $caching = Category::firstOrCreate(
            ['slug' => 'caching-read-scaling'],
            [
                'name' => 'Caching & Read Scaling',
                'description' => 'Offload read-heavy traffic using caches, read replicas, and edge layers.',
            ]
        );

        $async = Category::firstOrCreate(
            ['slug' => 'asynchronous-event-driven'],
            [
                'name' => 'Asynchronous & Event-Driven',
                'description' => 'Decouple bursty traffic and slow downstream dependencies with queues and worker pools.',
            ]
        );

        $challenges = [
            [
                'category_id' => $ha->id,
                'title' => 'Highly Available Auth Service',
                'slug' => 'highly-available-auth-service',
                'difficulty' => 'easy',
                'points' => 100,
                'summary' => 'Eliminate single-instance downtime during rolling deployments and traffic spikes.',
                'description' => 'All login and token validation traffic currently hits a single API instance backed by a single primary database. Any server restart or hardware fault logs out every user.',
                'requirements' => [
                    'Remove all 1x single points of failure across compute and storage',
                    'Distribute incoming requests across redundant API servers using a load balancer',
                    'Provide database failover redundancy',
                ],
                'is_published' => true,
            ],
            [
                'category_id' => $caching->id,
                'title' => 'High-Traffic URL Shortener',
                'slug' => 'high-traffic-url-shortener',
                'difficulty' => 'easy',
                'points' => 100,
                'summary' => 'Redesign a fragile single-instance redirect service handling a 95% read workload.',
                'description' => 'Every redirect lookup currently queries a single primary database directly, causing CPU saturation and timeouts during viral link spikes.',
                'requirements' => [
                    'Eliminate single points of failure across API and storage layers',
                    'Introduce a replicated cache layer in front of the primary database',
                    'Scale read capacity independently of primary writes',
                ],
                'is_published' => true,
            ],
            [
                'category_id' => $async->id,
                'title' => 'Zero-Downtime Payment Webhook Relay',
                'slug' => 'zero-downtime-payment-webhook-relay',
                'difficulty' => 'medium',
                'points' => 200,
                'summary' => 'Decouple payment webhook ingestion so events survive database maintenance without dropped orders.',
                'description' => 'Stripe and UPI webhooks hit a single API server that writes synchronously to PostgreSQL. When the database locks or deploys, providers time out and events are lost.',
                'requirements' => [
                    'Decouple webhook ingestion from database writes using a message queue',
                    'Process queued events with redundant async workers (2x or higher)',
                    'Ensure zero single points of failure across the ingestion pipeline',
                ],
                'is_published' => true,
            ],
            [
                'category_id' => $caching->id,
                'title' => 'Live Sports Leaderboard',
                'slug' => 'live-sports-leaderboard',
                'difficulty' => 'medium',
                'points' => 200,
                'summary' => 'Serve real-time rankings to 500,000 concurrent fans without overloading the primary database.',
                'description' => 'Clients poll a single API server every 2 seconds for updated scores while match events write to the same primary database.',
                'requirements' => [
                    'Serve leaderboard reads from a replicated cache or read replica tier',
                    'Keep score writes durable on a redundant storage layer',
                    'Eliminate all 1x compute and cache bottlenecks',
                ],
                'is_published' => true,
            ],
        ];

        foreach ($challenges as $challenge) {
            Challenge::firstOrCreate(
                ['slug' => $challenge['slug']],
                $challenge
            );
        }
    }
}

<?php

// 01.08 история назначений и снятия назначений членов жюри с сохранением подписей объектов

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jury_assignment_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('user_name');
            $table->string('target_type', 20);
            $table->unsignedBigInteger('target_id');
            $table->string('target_label');
            $table->string('action', 20);
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_name');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jury_assignment_histories');
    }
};
